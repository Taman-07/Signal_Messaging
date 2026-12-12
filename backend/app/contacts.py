"""List and add contacts for the signed-in user."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import find_user, get_current_user, get_db, normalize_identifier
from app.contact_schemas import ContactCreate, ContactPublic
from app.models import Contact, User


router = APIRouter(prefix="/contacts", tags=["Contacts"])


def contact_response(contact: Contact) -> ContactPublic:
    """Return the saved contact's profile without exposing database objects."""
    person = contact.contact_user
    return ContactPublic(
        id=contact.id,
        user_id=person.id,
        username=person.username,
        phone_number=person.phone_number,
        display_name=person.display_name,
        avatar_url=person.avatar_url,
        about=person.about,
        last_seen_at=(
            person.last_seen_at
            if person.preferences is None or person.preferences.show_online_status
            else None
        ),
    )


@router.get("", response_model=list[ContactPublic])
def list_contacts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ContactPublic]:
    """List the contacts saved by the signed-in user."""
    contacts = db.query(Contact).filter_by(owner_id=current_user.id).all()
    return [contact_response(contact) for contact in contacts]


@router.post("", response_model=ContactPublic, status_code=status.HTTP_201_CREATED)
def add_contact(
    payload: ContactCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ContactPublic:
    """Save an existing user as a contact using their phone or username."""
    identifier = normalize_identifier(payload.identifier)
    person = find_user(db, identifier)
    if person is None:
        raise HTTPException(status_code=404, detail="No account matches that phone or username.")
    if person.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot add yourself as a contact.")

    existing_contact = (
        db.query(Contact)
        .filter_by(owner_id=current_user.id, contact_user_id=person.id)
        .first()
    )
    if existing_contact is not None:
        raise HTTPException(status_code=409, detail="That person is already in your contacts.")

    contact = Contact(owner_id=current_user.id, contact_user_id=person.id)
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact_response(contact)
