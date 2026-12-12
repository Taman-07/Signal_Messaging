"""REST endpoints for loading conversations and sending saved messages."""

from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import and_, func, or_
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
    MessageSearchHit,
)
from app.models import (
    Conversation,
    ConversationHistoryClear,
    ConversationMember,
    Contact,
    HiddenConversation,
    Message,
    MessageAttachment,
    MessageReceipt,
    User,
    UserPreference,
    utc_now,
)
from app.realtime import (
    publish_conversation_presence,
    publish_conversation_hidden,
    publish_group_members_changed,
    publish_message,
    publish_read_receipt,
)


router = APIRouter(prefix="/conversations", tags=["Conversations"])

UPLOAD_DIRECTORY = Path(__file__).resolve().parents[1] / "uploads"
MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024
ALLOWED_ATTACHMENT_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
}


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
    if new_ids:
        db.query(HiddenConversation).filter(
            HiddenConversation.conversation_id == conversation_id,
            HiddenConversation.user_id.in_(new_ids),
        ).delete(synchronize_session=False)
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
            hidden = db.get(HiddenConversation, (current_user.id, conversation.id))
            if hidden is not None:
                db.delete(hidden)
                db.commit()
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


def restore_conversation_for_members(db: Session, conversation_id: int) -> None:
    """A new message makes a previously hidden chat visible again to its members."""
    db.query(HiddenConversation).filter_by(conversation_id=conversation_id).delete(
        synchronize_session=False,
    )


@router.delete("/{conversation_id}")
async def hide_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Hide one chat from this user's list without deleting anyone's messages."""
    require_member(db, conversation_id, current_user.id)
    latest_message_id = db.query(func.max(Message.id)).filter_by(conversation_id=conversation_id).scalar() or 0
    history_clear = db.get(ConversationHistoryClear, (current_user.id, conversation_id))
    if history_clear is None:
        db.add(
            ConversationHistoryClear(
                user_id=current_user.id,
                conversation_id=conversation_id,
                cleared_through_message_id=latest_message_id,
            )
        )
    else:
        history_clear.cleared_through_message_id = max(
            history_clear.cleared_through_message_id,
            latest_message_id,
        )
    hidden = db.get(HiddenConversation, (current_user.id, conversation_id))
    if hidden is None:
        db.add(HiddenConversation(user_id=current_user.id, conversation_id=conversation_id))
    db.commit()
    await publish_conversation_hidden(db, current_user.id, conversation_id)
    return {"message": "Chat deleted from your list."}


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
        attachment_name=message.attachment.file_name if message.attachment else None,
        attachment_content_type=message.attachment.content_type if message.attachment else None,
        attachment_size=message.attachment.file_size if message.attachment else None,
        attachment_url=(
            f"/conversations/{message.conversation_id}/messages/{message.id}/attachment"
            if message.attachment
            else None
        ),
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
    hidden_conversation_ids = {
        hidden.conversation_id
        for hidden in db.query(HiddenConversation).filter_by(user_id=current_user.id).all()
    }
    history_clear_ids = {
        clear.conversation_id: clear.cleared_through_message_id
        for clear in db.query(ConversationHistoryClear).filter_by(user_id=current_user.id).all()
    }
    summaries: list[ConversationSummary] = []

    for membership in memberships:
        conversation = membership.conversation
        if conversation.id in hidden_conversation_ids:
            continue
        last_message = (
            db.query(Message)
            .filter(
                Message.conversation_id == conversation.id,
                Message.id > history_clear_ids.get(conversation.id, 0),
            )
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

        last_message_preview = None
        last_message_status = None
        if last_message is not None:
            last_message_preview = last_message.body or (
                f"📎 {last_message.attachment.file_name}"
                if last_message.attachment is not None
                else None
            )
            last_message_status = message_response(last_message, current_user.id).status

        peer_last_seen_at = None
        if conversation.conversation_type == "direct" and other_member is not None:
            peer_preferences = db.get(UserPreference, other_member.user_id)
            if peer_preferences is None or peer_preferences.show_online_status:
                peer_last_seen_at = other_member.user.last_seen_at

        unread_query = db.query(Message).filter(
            Message.conversation_id == conversation.id,
            Message.sender_id != current_user.id,
            Message.id > history_clear_ids.get(conversation.id, 0),
        )
        if membership.last_read_message_id is not None:
            unread_query = unread_query.filter(Message.id > membership.last_read_message_id)

        summaries.append(
            ConversationSummary(
                id=conversation.id,
                conversation_type=conversation.conversation_type,
                title=title,
                avatar_url=avatar_url,
                last_message_preview=last_message_preview,
                last_message_at=last_message.created_at if last_message else None,
                last_message_sender_id=last_message.sender_id if last_message else None,
                last_message_status=last_message_status,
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


@router.get("/search", response_model=list[MessageSearchHit])
def search_messages(
    q: str = Query(min_length=1, max_length=120),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MessageSearchHit]:
    """Search messages across all conversations this user belongs to."""
    query_text = q.strip()
    if not query_text:
        return []

    memberships = (
        db.query(ConversationMember)
        .filter_by(user_id=current_user.id)
        .all()
    )
    hidden_conversation_ids = {
        hidden.conversation_id
        for hidden in db.query(HiddenConversation).filter_by(user_id=current_user.id).all()
    }
    memberships = [
        membership
        for membership in memberships
        if membership.conversation_id not in hidden_conversation_ids
    ]
    if not memberships:
        return []

    history_clear_ids = {
        clear.conversation_id: clear.cleared_through_message_id
        for clear in db.query(ConversationHistoryClear).filter_by(user_id=current_user.id).all()
    }

    conversation_meta: dict[int, tuple[str, str, str | None]] = {}
    for membership in memberships:
        conversation = membership.conversation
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
        conversation_meta[conversation.id] = (title, conversation.conversation_type, avatar_url)

    pattern = f"%{query_text}%"
    matching_messages = (
        db.query(Message)
        .outerjoin(MessageAttachment)
        .filter(
            or_(*[
                and_(
                    Message.conversation_id == conversation_id,
                    Message.id > history_clear_ids.get(conversation_id, 0),
                )
                for conversation_id in conversation_meta
            ]),
            or_(
                Message.body.ilike(pattern),
                MessageAttachment.file_name.ilike(pattern),
            ),
        )
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(30)
        .all()
    )

    results: list[MessageSearchHit] = []
    for message in matching_messages:
        title, conversation_type, avatar_url = conversation_meta[message.conversation_id]
        snippet = message.body or (
            f"📎 {message.attachment.file_name}"
            if message.attachment is not None
            else ""
        )
        results.append(
            MessageSearchHit(
                message_id=message.id,
                conversation_id=message.conversation_id,
                conversation_title=title,
                conversation_type=conversation_type,
                avatar_url=avatar_url,
                sender_name=message.sender.display_name,
                body=snippet,
                created_at=message.created_at,
            )
        )
    return results


@router.get("/{conversation_id}/messages", response_model=list[MessagePublic])
async def list_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MessagePublic]:
    """Load a chat's history and mark its messages as read by this user."""
    membership = require_member(db, conversation_id, current_user.id)
    history_clear = db.get(ConversationHistoryClear, (current_user.id, conversation_id))
    cleared_through_message_id = history_clear.cleared_through_message_id if history_clear else 0
    messages = (
        db.query(Message)
        .filter(
            Message.conversation_id == conversation_id,
            Message.id > cleared_through_message_id,
        )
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
    restore_conversation_for_members(db, conversation_id)
    db.commit()
    db.refresh(message)
    response = message_response(message, current_user.id)
    delivery_status = await publish_message(db, response.model_dump(mode="json"))
    return response.model_copy(update={"status": delivery_status})


@router.post(
    "/{conversation_id}/attachments",
    response_model=MessagePublic,
    status_code=status.HTTP_201_CREATED,
)
async def send_attachment(
    conversation_id: int,
    file: UploadFile = File(...),
    caption: str = Form(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessagePublic:
    """Save a small image or document as a normal, receipt-enabled chat message."""
    membership = require_member(db, conversation_id, current_user.id)
    original_name = Path(file.filename or "attachment").name
    suffix = Path(original_name).suffix.lower()
    content_type = ALLOWED_ATTACHMENT_TYPES.get(suffix)
    if content_type is None:
        raise HTTPException(status_code=415, detail="Choose a JPG, PNG, GIF, WebP, PDF, or TXT file.")

    contents = await file.read(MAX_ATTACHMENT_SIZE + 1)
    if not contents:
        raise HTTPException(status_code=400, detail="The selected file is empty.")
    if len(contents) > MAX_ATTACHMENT_SIZE:
        raise HTTPException(status_code=413, detail="Attachments must be 10 MB or smaller.")

    safe_name = original_name[:255]
    storage_key = f"{uuid4().hex}{suffix}"
    UPLOAD_DIRECTORY.mkdir(parents=True, exist_ok=True)
    stored_path = UPLOAD_DIRECTORY / storage_key
    stored_path.write_bytes(contents)

    try:
        conversation = membership.conversation
        message = Message(
            conversation_id=conversation_id,
            sender_id=current_user.id,
            body=caption.strip(),
        )
        db.add(message)
        db.flush()
        db.add(
            MessageAttachment(
                message_id=message.id,
                storage_key=storage_key,
                file_name=safe_name,
                content_type=content_type,
                file_size=len(contents),
            )
        )
        for member in conversation.members:
            if member.user_id == current_user.id:
                member.last_read_message_id = message.id
            else:
                db.add(MessageReceipt(message_id=message.id, user_id=member.user_id))
        conversation.last_message_at = message.created_at
        restore_conversation_for_members(db, conversation_id)
        db.commit()
    except Exception:
        db.rollback()
        stored_path.unlink(missing_ok=True)
        raise

    db.refresh(message)
    response = message_response(message, current_user.id)
    delivery_status = await publish_message(db, response.model_dump(mode="json"))
    return response.model_copy(update={"status": delivery_status})


@router.get("/{conversation_id}/messages/{message_id}/attachment")
def get_attachment(
    conversation_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Return an attachment only to a current member of its conversation."""
    require_member(db, conversation_id, current_user.id)
    history_clear = db.get(ConversationHistoryClear, (current_user.id, conversation_id))
    if history_clear is not None and message_id <= history_clear.cleared_through_message_id:
        raise HTTPException(status_code=404, detail="Attachment not found.")
    message = (
        db.query(Message)
        .filter_by(id=message_id, conversation_id=conversation_id)
        .first()
    )
    if message is None or message.attachment is None:
        raise HTTPException(status_code=404, detail="Attachment not found.")

    attachment = message.attachment
    stored_path = UPLOAD_DIRECTORY / attachment.storage_key
    if not stored_path.is_file():
        raise HTTPException(status_code=404, detail="Attachment file is missing from storage.")
    inline_image = attachment.content_type.startswith("image/")
    return FileResponse(
        stored_path,
        media_type=attachment.content_type,
        filename=None if inline_image else attachment.file_name,
        content_disposition_type="inline" if inline_image else "attachment",
    )
