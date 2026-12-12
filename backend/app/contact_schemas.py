"""Request and response shapes for contact management."""

from datetime import datetime

from pydantic import BaseModel, Field


class ContactCreate(BaseModel):
    identifier: str = Field(min_length=3, max_length=80)


class ContactPublic(BaseModel):
    id: int
    user_id: int
    username: str | None
    phone_number: str | None
    display_name: str
    avatar_url: str | None
    about: str | None
    last_seen_at: datetime | None = None
