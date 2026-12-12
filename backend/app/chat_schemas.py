"""Request and response shapes for conversation and message endpoints."""

from datetime import datetime

from pydantic import BaseModel, Field


class ConversationSummary(BaseModel):
    id: int
    conversation_type: str
    title: str
    avatar_url: str | None
    last_message_preview: str | None
    last_message_at: datetime | None
    last_message_sender_id: int | None
    last_message_status: str | None = None
    unread_count: int
    peer_user_id: int | None = None
    peer_last_seen_at: datetime | None = None


class MessageSearchHit(BaseModel):
    message_id: int
    conversation_id: int
    conversation_title: str
    conversation_type: str
    avatar_url: str | None
    sender_name: str
    body: str
    created_at: datetime


class MessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)


class MessagePublic(BaseModel):
    id: int
    conversation_id: int
    sender_id: int
    sender_name: str
    body: str
    created_at: datetime
    status: str
    attachment_name: str | None = None
    attachment_content_type: str | None = None
    attachment_size: int | None = None
    attachment_url: str | None = None


class DirectConversationCreate(BaseModel):
    contact_user_id: int


class GroupConversationCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    member_ids: list[int] = Field(default_factory=list, max_length=50)


class GroupMembersAdd(BaseModel):
    member_ids: list[int] = Field(min_length=1, max_length=50)


class GroupMemberPublic(BaseModel):
    user_id: int
    username: str | None
    display_name: str
    avatar_url: str | None
    role: str


class ConversationCreated(BaseModel):
    id: int
