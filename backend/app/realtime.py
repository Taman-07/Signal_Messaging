"""Authenticated WebSocket connections for live messages and presence."""

import json
from collections import defaultdict

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import or_

from app.auth import COOKIE_NAME, hash_token
from app.database import SessionLocal
from app.models import (
    AuthSession,
    Contact,
    Conversation,
    ConversationMember,
    MessageReceipt,
    User,
    UserPreference,
    utc_now,
)


router = APIRouter(tags=["Live updates"])


class ConnectionManager:
    """Keep the active browser connections grouped by their signed-in user."""

    def __init__(self) -> None:
        self.connections: dict[int, set[WebSocket]] = defaultdict(set)

    def online_user_ids(self) -> set[int]:
        return set(self.connections)

    def is_user_online(self, user_id: int) -> bool:
        return bool(self.connections.get(user_id))

    async def connect(self, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self.connections[user_id].add(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket) -> bool:
        """Remove this browser and return True when the user went fully offline."""
        user_connections = self.connections.get(user_id)
        if user_connections is None:
            return False
        user_connections.discard(websocket)
        if user_connections:
            return False
        self.connections.pop(user_id, None)
        return True

    async def send_to_users(self, user_ids: set[int], event: dict) -> set[int]:
        message = json.dumps(event)
        delivered_to: set[int] = set()
        for user_id in user_ids:
            for websocket in list(self.connections.get(user_id, set())):
                try:
                    await websocket.send_text(message)
                    delivered_to.add(user_id)
                except (RuntimeError, WebSocketDisconnect):
                    self.disconnect(user_id, websocket)
        return delivered_to

    async def send_to_conversation(
        self,
        db,
        conversation_id: int,
        event: dict,
        exclude_user_id: int | None = None,
    ) -> set[int]:
        member_ids = {
            member.user_id
            for member in db.query(ConversationMember)
            .filter_by(conversation_id=conversation_id)
            .all()
        }
        if exclude_user_id is not None:
            member_ids.discard(exclude_user_id)
        return await self.send_to_users(member_ids, event)


manager = ConnectionManager()


def related_user_ids(db, user_id: int) -> set[int]:
    """Find contacts and chat members who are allowed to see this user's presence."""
    contact_rows = (
        db.query(Contact)
        .filter(or_(Contact.owner_id == user_id, Contact.contact_user_id == user_id))
        .all()
    )
    related_ids = set()
    for contact in contact_rows:
        related_ids.add(contact.owner_id)
        related_ids.add(contact.contact_user_id)

    conversation_ids = {
        member.conversation_id
        for member in db.query(ConversationMember).filter_by(user_id=user_id).all()
    }
    if conversation_ids:
        related_ids.update(
            member.user_id
            for member in db.query(ConversationMember)
            .filter(ConversationMember.conversation_id.in_(conversation_ids))
            .all()
        )

    related_ids.discard(user_id)
    return related_ids


def visible_online_user_ids(db, user_ids: set[int]) -> set[int]:
    """Hide users who have turned off their online status."""
    connected_ids = manager.online_user_ids() & user_ids
    if not connected_ids:
        return set()
    preferences = (
        db.query(UserPreference)
        .filter(UserPreference.user_id.in_(connected_ids))
        .all()
    )
    hidden_ids = {
        preference.user_id
        for preference in preferences
        if not preference.show_online_status
    }
    return connected_ids - hidden_ids


async def publish_user_presence(db, user_id: int) -> None:
    """Send the user's current presence setting to contacts and chat members."""
    user = db.get(User, user_id)
    preferences = db.get(UserPreference, user_id)
    can_show_presence = preferences is None or preferences.show_online_status
    is_visible_online = manager.is_user_online(user_id) and (
        can_show_presence
    )
    last_seen_at = None
    if can_show_presence and not is_visible_online and user is not None and user.last_seen_at:
        last_seen_at = user.last_seen_at.isoformat()
    await manager.send_to_users(
        related_user_ids(db, user_id),
        {
            "type": "presence",
            "user_id": user_id,
            "online": is_visible_online,
            "last_seen_at": last_seen_at,
        },
    )


def authenticated_user_id(websocket: WebSocket) -> int | None:
    """Use the same HTTP-only session cookie as the regular API routes."""
    token = websocket.cookies.get(COOKIE_NAME)
    if token is None:
        return None

    db = SessionLocal()
    try:
        saved_session = (
            db.query(AuthSession)
            .filter(
                AuthSession.token_hash == hash_token(token),
                AuthSession.expires_at > utc_now(),
            )
            .first()
        )
        if saved_session is None:
            return None
        return saved_session.user_id
    finally:
        db.close()


@router.websocket("/ws")
async def live_updates(websocket: WebSocket) -> None:
    """Send presence updates and safely forward typing events to chat members."""
    origin = websocket.headers.get("origin")
    allowed_origins = {"http://localhost:3000", "http://127.0.0.1:3000", "https://signal-messaging-frontend.onrender.com"}
    if origin not in allowed_origins:
        await websocket.close(code=1008)
        return

    user_id = authenticated_user_id(websocket)
    if user_id is None:
        await websocket.close(code=4401)
        return

    db = SessionLocal()
    try:
        user = db.get(User, user_id)
        if user is None:
            await websocket.close(code=4401)
            return
        display_name = user.display_name
        visible_user_ids = related_user_ids(db, user_id)
        online_before_connect = visible_online_user_ids(
            db,
            related_user_ids(db, user_id),
        )
        await manager.connect(user_id, websocket)
        await websocket.send_json(
            {
                "type": "presence_snapshot",
                "online_user_ids": sorted(visible_user_ids & online_before_connect),
            }
        )
        await publish_user_presence(db, user_id)

        while True:
            event = await websocket.receive_json()
            if not isinstance(event, dict) or event.get("type") != "typing":
                continue

            try:
                conversation_id = int(event.get("conversation_id"))
            except (TypeError, ValueError):
                continue

            is_member = (
                db.query(ConversationMember)
                .filter_by(conversation_id=conversation_id, user_id=user_id)
                .first()
            )
            if is_member is None:
                continue

            await manager.send_to_conversation(
                db,
                conversation_id,
                {
                    "type": "typing",
                    "conversation_id": conversation_id,
                    "user_id": user_id,
                    "display_name": display_name,
                    "is_typing": bool(event.get("is_typing")),
                },
                exclude_user_id=user_id,
            )
    except WebSocketDisconnect:
        pass
    finally:
        is_offline = manager.disconnect(user_id, websocket)
        db.close()
        if is_offline:
            presence_db = SessionLocal()
            try:
                user = presence_db.get(User, user_id)
                if user is not None:
                    user.last_seen_at = utc_now()
                    presence_db.commit()
                await publish_user_presence(presence_db, user_id)
            finally:
                presence_db.close()


async def publish_message(db, message_data: dict) -> str:
    """Push a saved message and return its current sent, delivered, or read state."""
    conversation = db.get(Conversation, message_data["conversation_id"])
    delivered_user_ids = await manager.send_to_conversation(
        db,
        message_data["conversation_id"],
        {
            "type": "message",
            "message": message_data,
            "conversation_type": conversation.conversation_type if conversation else "direct",
        },
        exclude_user_id=message_data["sender_id"],
    )
    if delivered_user_ids:
        receipts = (
            db.query(MessageReceipt)
            .filter(
                MessageReceipt.message_id == message_data["id"],
                MessageReceipt.user_id.in_(delivered_user_ids),
            )
            .all()
        )
        delivered_at = utc_now()
        for receipt in receipts:
            if receipt.delivered_at is None:
                receipt.delivered_at = delivered_at
        db.commit()

    recipient_receipts = (
        db.query(MessageReceipt)
        .filter_by(message_id=message_data["id"])
        .all()
    )
    if recipient_receipts and all(receipt.read_at is not None for receipt in recipient_receipts):
        status = "read"
    elif recipient_receipts and all(receipt.delivered_at is not None for receipt in recipient_receipts):
        status = "delivered"
    else:
        status = "sent"

    await manager.send_to_users(
        {message_data["sender_id"]},
        {
            "type": "delivery_receipt",
            "conversation_id": message_data["conversation_id"],
            "message_id": message_data["id"],
            "status": status,
        },
    )
    return status


async def publish_conversation_presence(db, conversation_id: int) -> None:
    """Tell new chat members which of their conversation peers are already online."""
    member_ids = {
        member.user_id
        for member in db.query(ConversationMember)
        .filter_by(conversation_id=conversation_id)
        .all()
    }
    online_members = visible_online_user_ids(db, member_ids)
    for user_id in member_ids & manager.online_user_ids():
        for peer_id in online_members - {user_id}:
            await manager.send_to_users(
                {user_id},
                {"type": "presence", "user_id": peer_id, "online": True},
            )


async def publish_group_members_changed(
    db,
    conversation_id: int,
    removed_user_id: int | None = None,
) -> None:
    """Refresh member lists and chat lists after group membership changes."""
    await manager.send_to_conversation(
        db,
        conversation_id,
        {"type": "group_members_changed", "conversation_id": conversation_id},
    )
    if removed_user_id is not None:
        await manager.send_to_users(
            {removed_user_id},
            {"type": "conversation_removed", "conversation_id": conversation_id},
        )


async def publish_conversation_hidden(db, user_id: int, conversation_id: int) -> None:
    """Keep other open tabs for the same account in sync after hiding a chat."""
    await manager.send_to_users(
        {user_id},
        {"type": "conversation_hidden", "conversation_id": conversation_id},
    )


async def publish_read_receipt(
    db,
    conversation_id: int,
    reader_id: int,
    message_ids: list[int],
) -> None:
    """Tell chat participants which sent messages all recipients have now read."""
    if not message_ids:
        return
    await manager.send_to_conversation(
        db,
        conversation_id,
        {
            "type": "read_receipt",
            "conversation_id": conversation_id,
            "reader_id": reader_id,
            "message_ids": message_ids,
        },
    )


async def publish_message_deleted(
    db,
    conversation_id: int,
    message_id: int,
    scope: str,
    user_id: int,
) -> None:
    """Tell affected participants when a single message is deleted."""
    event = {
        "type": "message_deleted",
        "scope": scope,
        "conversation_id": conversation_id,
        "message_id": message_id,
    }
    if scope == "everyone":
        await manager.send_to_conversation(db, conversation_id, event)
    else:
        await manager.send_to_users({user_id}, event)


async def publish_message_reaction(
    db,
    conversation_id: int,
    message_id: int,
    reactions: list[dict],
) -> None:
    """Broadcast updated emoji reactions for a message to all chat members."""
    await manager.send_to_conversation(
        db,
        conversation_id,
        {
            "type": "message_reaction",
            "conversation_id": conversation_id,
            "message_id": message_id,
            "reactions": reactions,
        },
    )
