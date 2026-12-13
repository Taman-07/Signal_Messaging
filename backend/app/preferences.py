"""Persistent privacy, notification, appearance, and storage preferences."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user, get_db
from app.models import ConversationHistoryClear, ConversationMember, HiddenMessage, Message, User, UserPreference
from app.realtime import publish_user_presence
from app.schemas import PreferencesPublic, PreferencesUpdate, StorageSummary, UserPublic


router = APIRouter(prefix="/settings", tags=["Settings"])


def get_or_create_preferences(db: Session, user_id: int) -> UserPreference:
    """Return saved settings, creating the documented defaults for older accounts."""
    preferences = db.get(UserPreference, user_id)
    if preferences is None:
        preferences = UserPreference(user_id=user_id)
        db.add(preferences)
        db.commit()
        db.refresh(preferences)
    return preferences


def preferences_data(preferences: UserPreference) -> dict:
    """Convert the settings table row into a small JSON-safe response."""
    return {
        "show_online_status": preferences.show_online_status,
        "read_receipts_enabled": preferences.read_receipts_enabled,
        "notifications_enabled": preferences.notifications_enabled,
        "message_notifications": preferences.message_notifications,
        "group_notifications": preferences.group_notifications,
        "theme": preferences.theme,
    }


@router.get("/preferences", response_model=PreferencesPublic)
def read_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    preferences = get_or_create_preferences(db, current_user.id)
    return preferences_data(preferences)


@router.patch("/preferences", response_model=PreferencesPublic)
async def update_preferences(
    payload: PreferencesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    preferences = get_or_create_preferences(db, current_user.id)
    online_visibility_changed = preferences.show_online_status != payload.show_online_status

    for field_name, field_value in payload.model_dump().items():
        setattr(preferences, field_name, field_value)
    db.commit()

    if online_visibility_changed:
        await publish_user_presence(db, current_user.id)

    return preferences_data(preferences)


@router.get("/storage", response_model=StorageSummary)
def read_storage_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StorageSummary:
    conversation_ids = [
        membership.conversation_id
        for membership in db.query(ConversationMember).filter_by(user_id=current_user.id).all()
    ]
    messages = (
        db.query(Message).filter(Message.conversation_id.in_(conversation_ids)).all()
        if conversation_ids
        else []
    )
    clear_markers = {
        clear.conversation_id: clear.cleared_through_message_id
        for clear in db.query(ConversationHistoryClear).filter_by(user_id=current_user.id).all()
    }
    hidden_message_ids = {
        row.message_id
        for row in db.query(HiddenMessage).filter_by(user_id=current_user.id).all()
    }
    visible_messages = [
        message
        for message in messages
        if message.id > clear_markers.get(message.conversation_id, 0)
        and message.id not in hidden_message_ids
    ]
    return StorageSummary(
        conversation_count=len(conversation_ids),
        message_count=len(visible_messages),
        estimated_size_bytes=sum(
            len(message.body.encode("utf-8"))
            + (message.attachment.file_size if message.attachment is not None else 0)
            for message in visible_messages
        ),
    )


@router.get("/export")
def export_account_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Return a downloadable copy of this account's chats and profile."""
    memberships = db.query(ConversationMember).filter_by(user_id=current_user.id).all()
    chats = []
    for membership in memberships:
        conversation = membership.conversation
        if conversation.conversation_type == "group":
            title = conversation.name or "Unnamed group"
        else:
            other_member = next(
                (member for member in conversation.members if member.user_id != current_user.id),
                None,
            )
            title = other_member.user.display_name if other_member else "Direct chat"

        history_clear = db.get(ConversationHistoryClear, (current_user.id, conversation.id))
        cleared_through_message_id = history_clear.cleared_through_message_id if history_clear else 0
        hidden_message_ids = {
            row.message_id
            for row in db.query(HiddenMessage).filter_by(user_id=current_user.id).all()
        }
        messages_query = db.query(Message).filter(
            Message.conversation_id == conversation.id,
            Message.id > cleared_through_message_id,
        )
        if hidden_message_ids:
            messages_query = messages_query.filter(Message.id.notin_(hidden_message_ids))
        messages = messages_query.order_by(Message.created_at, Message.id).all()
        chats.append(
            {
                "conversation_id": conversation.id,
                "title": title,
                "messages": [
                    {
                        "sender": message.sender.display_name,
                        "body": message.body,
                        "created_at": message.created_at.isoformat(),
                        "attachment": (
                            {
                                "file_name": message.attachment.file_name,
                                "content_type": message.attachment.content_type,
                                "file_size": message.attachment.file_size,
                            }
                            if message.attachment is not None
                            else None
                        ),
                    }
                    for message in messages
                ],
            }
        )

    return {
        "profile": UserPublic.model_validate(current_user).model_dump(mode="json"),
        "chats": chats,
    }
