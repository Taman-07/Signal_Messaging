"""Create the tables and add sample users, chats, and messages."""

from datetime import timedelta

from app.database import Base, SessionLocal, engine
from app.models import (
    Contact,
    Conversation,
    ConversationMember,
    Message,
    MessageReceipt,
    User,
    utc_now,
)


def seed_database() -> None:
    """Create demo data once, so rerunning this script does not duplicate it."""
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as session:
        if session.query(User).first() is not None:
            print("Sample data already exists; nothing was added.")
            return

        alice = User(username="alice", phone_number="+10000000001", display_name="Alice Morgan")
        ben = User(username="ben", phone_number="+10000000002", display_name="Ben Carter")
        chloe = User(username="chloe", phone_number="+10000000003", display_name="Chloe Kim")
        session.add_all([alice, ben, chloe])
        session.flush()

        session.add_all(
            [
                Contact(owner=alice, contact_user=ben),
                Contact(owner=alice, contact_user=chloe),
                Contact(owner=ben, contact_user=alice),
            ]
        )

        direct_chat = Conversation(conversation_type="direct", created_by=alice.id)
        group_chat = Conversation(
            conversation_type="group",
            name="Weekend Plans",
            created_by=alice.id,
        )
        session.add_all([direct_chat, group_chat])
        session.flush()

        session.add_all(
            [
                ConversationMember(conversation=direct_chat, user=alice, role="admin"),
                ConversationMember(conversation=direct_chat, user=ben),
                ConversationMember(conversation=group_chat, user=alice, role="admin"),
                ConversationMember(conversation=group_chat, user=ben),
                ConversationMember(conversation=group_chat, user=chloe),
            ]
        )

        now = utc_now()
        direct_messages = [
            Message(
                conversation=direct_chat,
                sender=ben,
                body="Hey Alice, are we still meeting tomorrow?",
                created_at=now - timedelta(minutes=12),
            ),
            Message(
                conversation=direct_chat,
                sender=alice,
                body="Yes! I will be there around 10.",
                created_at=now - timedelta(minutes=10),
            ),
        ]
        group_messages = [
            Message(
                conversation=group_chat,
                sender=chloe,
                body="I found a nice place for lunch.",
                created_at=now - timedelta(minutes=35),
            ),
            Message(
                conversation=group_chat,
                sender=alice,
                body="Send us the details!",
                created_at=now - timedelta(minutes=32),
            ),
        ]
        session.add_all(direct_messages + group_messages)
        session.flush()

        direct_chat.last_message_at = direct_messages[-1].created_at
        group_chat.last_message_at = group_messages[-1].created_at

        session.add_all(
            [
                MessageReceipt(
                    message=direct_messages[1],
                    user=ben,
                    delivered_at=now - timedelta(minutes=9),
                    read_at=now - timedelta(minutes=8),
                ),
                MessageReceipt(
                    message=group_messages[1],
                    user=ben,
                    delivered_at=now - timedelta(minutes=31),
                ),
                MessageReceipt(
                    message=group_messages[1],
                    user=chloe,
                    delivered_at=now - timedelta(minutes=31),
                    read_at=now - timedelta(minutes=30),
                ),
            ]
        )

        # Alice has read the latest message in each seeded conversation.
        for member in [
            session.get(ConversationMember, (direct_chat.id, alice.id)),
            session.get(ConversationMember, (group_chat.id, alice.id)),
        ]:
            member.last_read_message_id = (
                direct_messages[-1].id if member.conversation_id == direct_chat.id else group_messages[-1].id
            )

        session.commit()
        print("Sample users, conversations, and messages were added.")


if __name__ == "__main__":
    seed_database()
