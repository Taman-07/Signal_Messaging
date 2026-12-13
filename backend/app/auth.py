"""Mocked OTP onboarding and database-backed login sessions."""

import hashlib
import os
import re
import secrets
from datetime import timedelta
from typing import Generator

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import AuthSession, User, utc_now
from app.seed import DEMO_USERNAMES
from app.schemas import (
    AuthResponse,
    OtpRequest,
    OtpSentResponse,
    OtpVerifyRequest,
    ProfileUpdate,
    RegisterRequest,
    UserPublic,
)


router = APIRouter(prefix="/auth", tags=["Authentication"])

DEMO_OTP = "123456"
COOKIE_NAME = "signal_session"
SESSION_LENGTH_DAYS = 7
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
COOKIE_SAMESITE = "none" if COOKIE_SECURE else "lax"


def normalize_identifier(identifier: str) -> str:
    """Normalize phone numbers and usernames so login lookup is consistent."""
    value = identifier.strip()
    phone_candidate = value.replace(" ", "").replace("-", "").replace("(", "").replace(")", "")

    if phone_candidate.startswith("+") or phone_candidate.isdigit():
        digits = "".join(character for character in phone_candidate if character.isdigit())
        if len(digits) < 3:
            raise HTTPException(status_code=400, detail="Enter a valid phone number.")
        return f"+{digits}"

    if value.startswith("@"):
        value = value[1:].strip()

    if len(value) < 3:
        raise HTTPException(status_code=400, detail="Enter a username with at least 3 characters.")
    return value.lower()


def find_user(db: Session, identifier: str) -> User | None:
    """Find a user by normalized phone number or username."""
    if identifier.startswith("+"):
        return db.query(User).filter(User.phone_number == identifier).first()
    return db.query(User).filter(User.username == identifier).first()


def get_db() -> Generator[Session, None, None]:
    """Give one API request a database session, then always close it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def hash_token(token: str) -> str:
    """Store a one-way hash of the browser token instead of the token itself."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(db: Session, user: User, response: Response) -> None:
    """Save a new session and place its secret token in an HTTP-only cookie."""
    token = secrets.token_urlsafe(32)
    db.add(
        AuthSession(
            token_hash=hash_token(token),
            user_id=user.id,
            expires_at=utc_now() + timedelta(days=SESSION_LENGTH_DAYS),
        )
    )
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=SESSION_LENGTH_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
    )


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    """Reject missing or expired sessions and return the signed-in user."""
    token = request.cookies.get(COOKIE_NAME)
    if token is None:
        raise HTTPException(status_code=401, detail="Please log in.")

    saved_session = (
        db.query(AuthSession)
        .filter(
            AuthSession.token_hash == hash_token(token),
            AuthSession.expires_at > utc_now(),
        )
        .first()
    )
    if saved_session is None:
        raise HTTPException(status_code=401, detail="Your session expired. Please log in again.")

    user = db.get(User, saved_session.user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="This session no longer has a user.")
    return user


@router.get("/demo-accounts", response_model=list[UserPublic])
def list_demo_accounts(db: Session = Depends(get_db)) -> list[UserPublic]:
    """Return seeded demo accounts for one-click sign-in on the login screen."""
    users = db.query(User).filter(User.username.in_(DEMO_USERNAMES)).all()
    order = {username: index for index, username in enumerate(DEMO_USERNAMES)}
    users.sort(key=lambda user: order.get(user.username or "", len(order)))
    return [UserPublic.model_validate(user) for user in users]


@router.post("/request-otp", response_model=OtpSentResponse)
def request_otp(payload: OtpRequest) -> OtpSentResponse:
    """Return the fixed demo OTP; this assignment does not send real SMS."""
    normalize_identifier(payload.identifier)
    return OtpSentResponse(
        message="Use the demo code below. No SMS was sent.",
        demo_otp=DEMO_OTP,
    )


@router.post("/verify-otp", response_model=AuthResponse)
def verify_otp(
    payload: OtpVerifyRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Log in an existing user, or tell the frontend to collect a profile."""
    if payload.otp != DEMO_OTP:
        raise HTTPException(status_code=400, detail="The demo OTP is incorrect.")

    identifier = normalize_identifier(payload.identifier)
    user = find_user(db, identifier)
    if user is None:
        return AuthResponse(needs_registration=True, identifier=identifier)

    create_session(db, user, response)
    db.commit()
    return AuthResponse(
        needs_registration=False,
        identifier=identifier,
        user=UserPublic.model_validate(user),
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Create a new profile after the demo OTP has been entered."""
    if payload.otp != DEMO_OTP:
        raise HTTPException(status_code=400, detail="The demo OTP is incorrect.")

    identifier = normalize_identifier(payload.identifier)
    if find_user(db, identifier) is not None:
        raise HTTPException(status_code=409, detail="That account already exists. Please log in.")

    display_name = payload.display_name.strip()
    if not display_name:
        raise HTTPException(status_code=400, detail="Display name cannot be blank.")

    if identifier.startswith("+"):
        user = User(
            username=None,
            phone_number=identifier,
            display_name=display_name,
            avatar_url=payload.avatar_url,
        )
    else:
        user = User(
            username=identifier,
            phone_number=None,
            display_name=display_name,
            avatar_url=payload.avatar_url,
        )

    db.add(user)
    db.flush()
    create_session(db, user, response)
    db.commit()

    return AuthResponse(
        needs_registration=False,
        identifier=identifier,
        user=UserPublic.model_validate(user),
    )


@router.get("/me", response_model=UserPublic)
def get_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    """Return the profile belonging to the session cookie."""
    return UserPublic.model_validate(current_user)


@router.patch("/me", response_model=UserPublic)
def update_me(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserPublic:
    """Update the editable profile fields for the signed-in user."""
    display_name = payload.display_name.strip()
    if not display_name:
        raise HTTPException(status_code=400, detail="Display name cannot be blank.")

    username = payload.username.strip().lower() if payload.username else None
    if username is None and current_user.phone_number is None:
        raise HTTPException(
            status_code=400,
            detail="Keep a username because this account has no phone number for sign-in.",
        )
    if username and not re.fullmatch(r"[a-z0-9_.]{3,40}", username):
        raise HTTPException(
            status_code=400,
            detail="Username must be 3–40 characters using letters, numbers, dots, or underscores.",
        )
    if username:
        existing_user = (
            db.query(User)
            .filter(User.username == username, User.id != current_user.id)
            .first()
        )
        if existing_user is not None:
            raise HTTPException(status_code=409, detail="That username is already in use.")

    current_user.display_name = display_name
    current_user.username = username
    about = payload.about.strip() if payload.about else ""
    avatar_url = payload.avatar_url.strip() if payload.avatar_url else ""
    current_user.about = about or None
    current_user.avatar_url = avatar_url or None
    db.commit()
    db.refresh(current_user)
    return UserPublic.model_validate(current_user)


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Delete the saved session and remove the browser cookie."""
    token = request.cookies.get(COOKIE_NAME)
    if token is not None:
        saved_session = db.get(AuthSession, hash_token(token))
        if saved_session is not None:
            db.delete(saved_session)
            db.commit()

    response.delete_cookie(
        key=COOKIE_NAME,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
    )
    return {"message": "Logged out."}
