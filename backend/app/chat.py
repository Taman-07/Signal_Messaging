"""REST endpoints for loading conversations and sending saved messages."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user, get_db
from app.chat_schemas import (
    ConversationCreated,
    ConversationSummary,
    DirectConversationCreate,
    GroupMemberPublic,
    GroupMembersAdd,
    GroupConversationCreate,
    MessageCreate,
    MessagePublic,
)
from app.models import (
    Conversation,
    ConversationMember,
    Contact,
    Message,
    MessageReceipt,
    User,
    UserPreference,
    utc_now,
)
from app.realtime import (
    publish_conversation_presence,
    publish_group_members_changed,
    publish_message,
    publish_read_receipt,
)


router = APIRouter(prefix="/conversations", tags=["Conversations"])


def group_member_response(membership: ConversationMember) -> GroupMemberPublic:
    person = membership.user
    return GroupMemberPublic(
        user_id=person.id,
        username=person.username,
        display_name=person.display_name,
        avatar_url=person.avatar_url,
        role=membership.role,
    )


def require_group_admin(
    db: Session,
    conversation_id: int,
    user_id: int,
) -> tuple[Conversation, ConversationMember]:
    membership = require_member(db, conversation_id, user_id)
    conversation = membership.conversation
    if conversation.conversation_type != "group":
        raise HTTPException(status_code=400, detail="Member controls are only available in groups.")
    if membership.role != "admin":
        raise HTTPException(status_code=403, detail="Only a group admin can manage members.")
    return conversation, membership


@router.get("/{conversation_id}/members", response_model=list[GroupMemberPublic])
def list_group_members(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[GroupMemberPublic]:
    membership = require_member(db, conversation_id, current_user.id)
    if membership.conversation.conversation_type != "group":
        raise HTTPException(status_code=400, detail="This conversation is not a group.")
    members = sorted(
        membership.conversation.members,
        key=lambda item: (item.role != "admin", item.user.display_name.casefold()),
    )
    return [group_member_response(member) for member in members]


@router.post("/{conversation_id}/members", response_model=list[GroupMemberPublic])
async def add_group_members(
    conversation_id: int,
    payload: GroupMembersAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[GroupMemberPublic]:
    conversation, _ = require_group_admin(db, conversation_id, current_user.id)
    requested_ids = set(payload.member_ids) - {current_user.id}
    if not requested_ids:
        raise HTTPException(status_code=400, detail="Choose at least one other person.")

    contact_ids = {
        contact.contact_user_id
        for contact in db.query(Contact)
        .filter(Contact.owner_id == current_user.id, Contact.contact_user_id.in_(requested_ids))
        .all()
    }
    if contact_ids != requested_ids:
        raise HTTPException(status_code=403, detail="You can add people from your contacts only.")

    existing_ids = {member.user_id for member in conversation.members}
    new_ids = requested_ids - existing_ids
    for member_id in new_ids:
        db.add(
            ConversationMember(
                conversation_id=conversation_id,
                user_id=member_id,
                role="member",
            )
        )
    db.commit()
    await publish_group_members_changed(db, conversation_id)
    await publish_conversation_presence(db, conversation_id)
    # The relationship was loaded above to check for duplicates. Expire it so
    # the response includes the memberships that were just inserted.
    db.expire(conversation, ["members"])
    return list_group_members(conversation_id, db, current_user)


@router.delete("/{conversation_id}/members/{member_user_id}")
async def remove_group_member(
    conversation_id: int,
    member_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    conversation, current_membership = require_group_admin(db, conversation_id, current_user.id)
    target = next(
        (member for member in conversation.members if member.user_id == member_user_id),
        None,
    )
    if target is None:
        raise HTTPException(status_code=404, detail="That person is not in this group.")
    if target.role == "admin":
        raise HTTPException(status_code=400, detail="A group admin cannot be removed.")
    if member_user_id == current_user.id and current_membership.role == "admin":
        raise HTTPException(status_code=400, detail="Transfer admin access before leaving the group.")

    db.delete(target)
    db.commit()
    await publish_group_members_changed(db, conversation_id, removed_user_id=member_user_id)
    return {"message": "Group member removed."}


@router.post("/direct", response_model=ConversationCreated, status_code=status.HTTP_201_CREATED)
async def create_direct_conversation(
    payload: DirectConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConversationCreated:
    """Start or reopen a direct chat with one of the user's contacts."""
    contact = (
        db.query(Contact)
        .filter_by(owner_id=current_user.id, contact_user_id=payload.contact_user_id)
        .first()
    )
    if contact is None:
        raise HTTPException(status_code=404, detail="Add this person as a contact first.")

    memberships = db.query(ConversationMember).filter_by(user_id=current_user.id).all()
    for membership in memberships:
        conversation = membership.conversation
        member_ids = {member.user_id for member in conversation.members}
        if conversation.conversation_type == "direct" and payload.contact_user_id in member_ids:
            return ConversationCreated(id=conversation.id)

    conversation = Conversation(conversation_type="direct", created_by=current_user.id)
    db.add(conversation)
    db.flush()
    db.add_all(
        [
            ConversationMember(conversation_id=conversation.id, user_id=current_user.id),
            ConversationMember(conversation_id=conversation.id, user_id=payload.contact_user_id),
        ]
    )
    db.commit()
    await publish_conversation_presence(db, conversation.id)
    return ConversationCreated(id=conversation.id)


@router.post("/groups", response_model=ConversationCreated, status_code=status.HTTP_201_CREATED)
async def create_group_conversation(
    payload: GroupConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConversationCreated:
    """Create a group and make its creator the group admin."""
    group_name = payload.name.strip()
    if not group_name:
        raise HTTPException(status_code=400, detail="Group name cannot be blank.")

    member_ids = set(payload.member_ids)
    member_ids.add(current_user.id)
    if len(member_ids) < 2:
        raise HTTPException(status_code=400, detail="Choose at least one other group member.")

    existing_users = db.query(User).filter(User.id.in_(member_ids)).all()
    if len(existing_users) != len(member_ids):
        raise HTTPException(status_code=404, detail="One or more group members were not found.")

    conversation = Conversation(
        conversation_type="group",
        name=group_name,
        created_by=current_user.id,
    )
    db.add(conversation)
    db.flush()

    for member_id in member_ids:
        db.add(
            ConversationMember(
                conversation_id=conversation.id,
                user_id=member_id,
                role="admin" if member_id == current_user.id else "member",
            )
        )

    db.commit()
    await publish_conversation_presence(db, conversation.id)
    return ConversationCreated(id=conversation.id)


def require_member(
    db: Session,
    conversation_id: int,
    user_id: int,
) -> ConversationMember:
    """Return the user's membership, or hide chats they do not belong to."""
    membership = (
        db.query(ConversationMember)
        .filter_by(conversation_id=conversation_id, user_id=user_id)
        .first()
    )
    if membership is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return membership


def message_response(message: Message, current_user_id: int) -> MessagePublic:
    """Convert a database message into safe data for the frontend."""
    if message.sender_id != current_user_id:
        message_status = "received"
    else:
        recipient_receipts = [
            receipt for receipt in message.receipts if receipt.user_id != current_user_id
        ]
        if recipient_receipts and all(receipt.read_at is not None for receipt in recipient_receipts):
            message_status = "read"
        elif recipient_receipts and all(
            receipt.delivered_at is not None for receipt in recipient_receipts
        ):
            message_status = "delivered"
        else:
            message_status = "sent"

    return MessagePublic(
        id=message.id,
        conversation_id=message.conversation_id,
        sender_id=message.sender_id,
        sender_name=message.sender.display_name,
        body=message.body,
        created_at=message.created_at,
        status=message_status,
    )


@router.get("", response_model=list[ConversationSummary])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ConversationSummary]:
    """List chats for the signed-in user, newest activity first."""
    memberships = (
        db.query(ConversationMember)
        .filter_by(user_id=current_user.id)
        .all()
    )
    summaries: list[ConversationSummary] = []

    for membership in memberships:
        conversation = membership.conversation
        last_message = (
            db.query(Message)
            .filter_by(conversation_id=conversation.id)
            .order_by(Message.created_at.desc(), Message.id.desc())
            .first()
        )

        if conversation.conversation_type == "group":
            title = conversation.name or "Unnamed group"
            avatar_url = conversation.avatar_url
        else:
            other_member = next(
                (member for member in conversation.members if member.user_id != current_user.id),
                None,
            )
            title = other_member.user.display_name if other_member else "Direct chat"
            avatar_url = other_member.user.avatar_url if other_member else None

        peer_last_seen_at = None
        if conversation.conversation_type == "direct" and other_member is not None:
            peer_preferences = db.get(UserPreference, other_member.user_id)
            if peer_preferences is None or peer_preferences.show_online_status:
                peer_last_seen_at = other_member.user.last_seen_at

        unread_query = db.query(Message).filter(
            Message.conversation_id == conversation.id,
            Message.sender_id != current_user.id,
        )
        if membership.last_read_message_id is not None:
            unread_query = unread_query.filter(Message.id > membership.last_read_message_id)

        summaries.append(
            ConversationSummary(
                id=conversation.id,
                conversation_type=conversation.conversation_type,
                title=title,
                avatar_url=avatar_url,
                last_message_preview=last_message.body if last_message else None,
                last_message_at=last_message.created_at if last_message else None,
                last_message_sender_id=last_message.sender_id if last_message else None,
                unread_count=unread_query.count(),
                peer_user_id=(
                    other_member.user_id
                    if conversation.conversation_type == "direct" and other_member
                    else None
                ),
                peer_last_seen_at=peer_last_seen_at,
            )
        )

    summaries.sort(
        key=lambda item: (item.last_message_at is not None, item.last_message_at),
        reverse=True,
    )
    return summaries


@router.get("/{conversation_id}/messages", response_model=list[MessagePublic])
async def list_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MessagePublic]:
    """Load a chat's history and mark its messages as read by this user."""
    membership = require_member(db, conversation_id, current_user.id)
    messages = (
        db.query(Message)
        .filter_by(conversation_id=conversation_id)
        .order_by(Message.created_at, Message.id)
        .all()
    )

    read_message_ids: list[int] = []
    if messages:
        preferences = db.get(UserPreference, current_user.id)
        read_receipts_enabled = preferences is None or preferences.read_receipts_enabled
        if read_receipts_enabled:
            read_time = utc_now()
            for message in messages:
                receipt = (
                    db.query(MessageReceipt)
                    .filter_by(message_id=message.id, user_id=current_user.id)
                    .first()
                )
                if receipt is not None and receipt.read_at is None:
                    receipt.read_at = read_time

        membership.last_read_message_id = messages[-1].id
        db.commit()

        if read_receipts_enabled:
            read_message_ids = [
                message.id
                for message in messages
                if message.sender_id != current_user.id
                and message_response(message, message.sender_id).status == "read"
            ]
            await publish_read_receipt(
                db,
                conversation_id,
                current_user.id,
                read_message_ids,
            )

    return [message_response(message, current_user.id) for message in messages]


@router.post(
    "/{conversation_id}/messages",
    response_model=MessagePublic,
    status_code=status.HTTP_201_CREATED,
)
async def send_message(
    conversation_id: int,
    payload: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessagePublic:
    """Save a message, add recipient receipt rows, and update chat activity."""
    membership = require_member(db, conversation_id, current_user.id)
    body = payload.body.strip()
    if not body:
        raise HTTPException(status_code=400, detail="Message cannot be blank.")

    conversation = membership.conversation
    message = Message(
        conversation_id=conversation_id,
        sender_id=current_user.id,
        body=body,
    )
    db.add(message)
    db.flush()

    for member in conversation.members:
        if member.user_id == current_user.id:
            member.last_read_message_id = message.id
        else:
            db.add(MessageReceipt(message_id=message.id, user_id=member.user_id))

    conversation.last_message_at = message.created_at
    db.commit()
    db.refresh(message)
    response = message_response(message, current_user.id)
    delivery_status = await publish_message(db, response.model_dump(mode="json"))
    return response.model_copy(update={"status": delivery_status})
