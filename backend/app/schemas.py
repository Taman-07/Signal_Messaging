"""Validate data sent to and returned from the authentication API."""

from pydantic import BaseModel, ConfigDict, Field


class OtpRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=80)


class OtpSentResponse(BaseModel):
    message: str
    demo_otp: str


class OtpVerifyRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=80)
    otp: str = Field(pattern=r"^\d{6}$")


class RegisterRequest(OtpVerifyRequest):
    display_name: str = Field(min_length=1, max_length=80)
    avatar_url: str | None = Field(default=None, max_length=500)


class ProfileUpdate(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)
    username: str | None = Field(default=None, max_length=40)
    about: str | None = Field(default=None, max_length=160)
    avatar_url: str | None = Field(default=None, max_length=500)


class PreferencesUpdate(BaseModel):
    show_online_status: bool
    read_receipts_enabled: bool
    notifications_enabled: bool
    message_notifications: bool
    group_notifications: bool
    theme: str = Field(pattern=r"^(light|dark|system)$")


class PreferencesPublic(PreferencesUpdate):
    pass


class StorageSummary(BaseModel):
    conversation_count: int
    message_count: int
    estimated_size_bytes: int


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str | None
    phone_number: str | None
    display_name: str
    avatar_url: str | None
    about: str | None


class AuthResponse(BaseModel):
    needs_registration: bool
    identifier: str
    user: UserPublic | None = None
