"""Create the tables and add sample users, chats, and messages."""

from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine, ensure_schema_columns
from app.models import (
    Contact,
    Conversation,
    ConversationMember,
    Message,
    MessageReaction,
    MessageReceipt,
    User,
    UserPreference,
    utc_now,
)

DEMO_USERNAMES: tuple[str, ...] = (
    "aarav",
    "ananya",
    "rohan",
    "priya",
    "vikram",
    "meera",
)

DEMO_USER_SPECS: tuple[dict[str, object], ...] = (
    {
        "username": "aarav",
        "phone_number": "+919811042101",
        "display_name": "Aarav Sharma",
        "about": "Engineering Lead · Bengaluru",
        "seen_minutes_ago": 1,
    },
    {
        "username": "ananya",
        "phone_number": "+919820154302",
        "display_name": "Ananya Iyer",
        "about": "Product Manager · Mumbai",
        "seen_minutes_ago": 2,
    },
    {
        "username": "rohan",
        "phone_number": "+919845067803",
        "display_name": "Rohan Verma",
        "about": "Backend Architect · Hyderabad",
        "seen_minutes_ago": 6,
    },
    {
        "username": "priya",
        "phone_number": "+919880234504",
        "display_name": "Priya Nair",
        "about": "UI/UX Design Lead · Kochi",
        "seen_minutes_ago": 4,
    },
    {
        "username": "vikram",
        "phone_number": "+919810345605",
        "display_name": "Vikram Mehta",
        "about": "DevOps & Cloud · Gurugram",
        "seen_minutes_ago": 14,
    },
    {
        "username": "meera",
        "phone_number": "+919823456706",
        "display_name": "Meera Kulkarni",
        "about": "QA & Release Manager · Pune",
        "seen_minutes_ago": 9,
    },
)


def _find_direct_conversation(session: Session, user_a_id: int, user_b_id: int) -> Conversation | None:
    """Return an existing direct conversation between two users, if any."""
    memberships = session.query(ConversationMember).filter_by(user_id=user_a_id).all()
    for membership in memberships:
        conv = membership.conversation
        if conv.conversation_type != "direct":
            continue
        member_ids = {member.user_id for member in conv.members}
        if member_ids == {user_a_id, user_b_id}:
            return conv
    return None


def seed_database() -> None:
    """Ensure all demo profiles, contacts, personal chats, and groups exist idempotently."""
    Base.metadata.create_all(bind=engine)
    ensure_schema_columns(engine)

    with SessionLocal() as session:
        now = utc_now()
        users_by_username: dict[str, User] = {}

        for spec in DEMO_USER_SPECS:
            username = str(spec["username"])
            phone_number = str(spec["phone_number"])
            user = (
                session.query(User)
                .filter((User.username == username) | (User.phone_number == phone_number))
                .first()
            )
            if user is None:
                user = User(
                    username=username,
                    phone_number=phone_number,
                    display_name=str(spec["display_name"]),
                    about=str(spec["about"]),
                    last_seen_at=now - timedelta(minutes=int(spec["seen_minutes_ago"])),
                )
                session.add(user)
                session.flush()
            else:
                if not user.username:
                    user.username = username
                if not user.about:
                    user.about = str(spec["about"])
                if user.last_seen_at is None:
                    user.last_seen_at = now - timedelta(minutes=int(spec["seen_minutes_ago"]))
                if not user.display_name or user.display_name == username:
                    user.display_name = str(spec["display_name"])
            if session.get(UserPreference, user.id) is None:
                session.add(UserPreference(user_id=user.id))
            users_by_username[username] = user

        session.flush()

        # Ensure every demo user has all other 5 demo users saved in contacts.
        demo_users = [users_by_username[uname] for uname in DEMO_USERNAMES]
        for owner in demo_users:
            for peer in demo_users:
                if owner.id == peer.id:
                    continue
                if session.query(Contact).filter_by(owner_id=owner.id, contact_user_id=peer.id).first() is None:
                    session.add(Contact(owner_id=owner.id, contact_user_id=peer.id))

        session.flush()

        def populate_thread(
            conversation: Conversation,
            participant_users: list[User],
            entries: list[tuple[str, str, int, int | None]],
            reactions_spec: list[tuple[int, str, str]] | None = None,
            unread_for: set[str] | None = None,
        ) -> None:
            """Create messages, reply links, reactions, and receipts if conversation is empty."""
            if session.query(Message).filter_by(conversation_id=conversation.id).first() is not None:
                return

            unread_usernames = unread_for or set()
            members_map: dict[int, ConversationMember] = {}
            for member in session.query(ConversationMember).filter_by(conversation_id=conversation.id).all():
                members_map[member.user_id] = member

            created_messages: list[Message] = []
            for sender_uname, body, minutes_ago, reply_idx in entries:
                sender = users_by_username[sender_uname]
                reply_target = created_messages[reply_idx] if reply_idx is not None else None
                msg = Message(
                    conversation_id=conversation.id,
                    sender_id=sender.id,
                    reply_to_message_id=reply_target.id if reply_target else None,
                    body=body,
                    created_at=now - timedelta(minutes=minutes_ago),
                )
                session.add(msg)
                session.flush()
                created_messages.append(msg)

            conversation.last_message_at = created_messages[-1].created_at
            last_index = len(created_messages) - 1

            for index, msg in enumerate(created_messages):
                is_latest = index == last_index
                for participant in participant_users:
                    if participant.id == msg.sender_id:
                        continue
                    is_unread = is_latest and (participant.username in unread_usernames)
                    session.add(
                        MessageReceipt(
                            message=msg,
                            user=participant,
                            delivered_at=msg.created_at + timedelta(seconds=20),
                            read_at=None if is_unread else msg.created_at + timedelta(minutes=1),
                        )
                    )

            for participant in participant_users:
                member = members_map.get(participant.id)
                if member is None:
                    continue
                if participant.username in unread_usernames and len(created_messages) > 1:
                    member.last_read_message_id = created_messages[-2].id
                elif participant.username not in unread_usernames:
                    member.last_read_message_id = created_messages[-1].id

            for msg_idx, reactor_uname, emoji in reactions_spec or []:
                if 0 <= msg_idx < len(created_messages):
                    reactor = users_by_username[reactor_uname]
                    if session.get(MessageReaction, (created_messages[msg_idx].id, reactor.id)) is None:
                        session.add(
                            MessageReaction(
                                message_id=created_messages[msg_idx].id,
                                user_id=reactor.id,
                                emoji=emoji,
                                created_at=created_messages[msg_idx].created_at + timedelta(minutes=2),
                            )
                        )

        # All 15 pairwise 1:1 personal chats so every person sees all 5 peers in their chat list.
        direct_threads: list[tuple[str, str, list[tuple[str, str, int, int | None]], list[tuple[int, str, str]], set[str]]] = [
            (
                "aarav",
                "ananya",
                [
                    ("ananya", "Hi Aarav, did we receive final sign-off on the Q4 payment gateway rollout?", 48, None),
                    ("aarav", "Yes, compliance cleared the audit notes this morning. Rohan is running the final staging check now.", 44, None),
                    ("ananya", "Great, let's review the release checklist at 4:30 PM IST before tagging the build.", 39, None),
                    ("aarav", "Sounds good. I'll share the updated rollout tracker here shortly.", 34, 2),
                    ("ananya", "Perfect. Could you confirm if the Bengaluru infra team is on standby for the cutover?", 5, None),
                ],
                [(1, "ananya", "👍"), (3, "ananya", "❤️")],
                {"aarav"},
            ),
            (
                "aarav",
                "rohan",
                [
                    ("rohan", "Aarav, I profiled the /conversations query — indexing created_at brought p95 latency down to 28 ms.", 110, None),
                    ("aarav", "Solid improvement! Did you run the load test with concurrent WebSocket connections as well?", 102, 0),
                    ("rohan", "Running a 500-user soak test right now. Memory usage is holding steady at 140 MB.", 95, None),
                    ("aarav", "Keep me posted once the benchmark report finishes so we can include it in the sprint review.", 85, None),
                ],
                [(0, "aarav", "🔥"), (2, "aarav", "👍")],
                {"rohan"},
            ),
            (
                "aarav",
                "priya",
                [
                    ("priya", "Hi Aarav, I uploaded the updated Figma specs for the mobile chat header and dark mode contrast.", 165, None),
                    ("aarav", "Just reviewed them — the typography spacing looks much cleaner on smaller viewports.", 152, None),
                    ("priya", "Thanks! Should we keep the compact timestamp alignment across both direct and group threads?", 140, 1),
                ],
                [(1, "priya", "❤️")],
                set(),
            ),
            (
                "aarav",
                "vikram",
                [
                    ("vikram", "Morning Aarav, the staging cluster is live with the updated environment variables and health probes.", 245, None),
                    ("aarav", "Thanks for setting up the zero-downtime deploy hook, Vikram.", 230, None),
                    ("vikram", "Anytime. Ping me once you're ready to promote the release branch to production.", 218, None),
                ],
                [(0, "aarav", "🙌")],
                set(),
            ),
            (
                "aarav",
                "meera",
                [
                    ("meera", "Hi Aarav, the automated regression suite for v2.4 completed with 148/148 checks passing.", 195, None),
                    ("aarav", "Awesome news, Meera. Any edge cases around attachment uploads or read receipts?", 182, 0),
                    ("meera", "All attachment size limits and WebSocket receipt sync passed. We're clear from QA.", 170, None),
                ],
                [(2, "aarav", "👍")],
                set(),
            ),
            (
                "ananya",
                "rohan",
                [
                    ("ananya", "Hi Rohan, are the webhook retry metrics exposed on the partner dashboard yet?", 210, None),
                    ("rohan", "Yes, merged the endpoint this afternoon — delivery success rate and retry counts are both live.", 196, None),
                    ("ananya", "Wonderful, I'll walk the enterprise onboarding team through it tomorrow morning.", 185, None),
                ],
                [(1, "ananya", "🙌")],
                set(),
            ),
            (
                "ananya",
                "priya",
                [
                    ("ananya", "Hi Priya, enterprise stakeholders really liked the new onboarding flow during yesterday's demo.", 240, None),
                    ("priya", "Glad to hear that! Did anyone note any friction with group member permissions?", 228, None),
                    ("ananya", "Only a small request to highlight admin badges next to member names, which we already support.", 215, None),
                ],
                [(0, "priya", "❤️")],
                set(),
            ),
            (
                "ananya",
                "vikram",
                [
                    ("ananya", "Vikram, do we have staging uptime metrics for the last 14 days for the client SLA deck?", 305, None),
                    ("vikram", "99.98% uptime over the past two weeks. I'll export the Grafana snapshot for your slides.", 292, None),
                    ("ananya", "Thanks Vikram, please drop it here whenever ready.", 280, None),
                ],
                [(1, "ananya", "👍")],
                set(),
            ),
            (
                "ananya",
                "meera",
                [
                    ("meera", "Ananya, I updated the UAT sign-off sheet with all mobile Safari and Chrome scenarios.", 260, None),
                    ("ananya", "Perfect, thank you! Should we schedule a quick 15-minute triage before release freeze?", 248, None),
                    ("meera", "Yes, 2:00 PM IST works well on my calendar.", 235, 1),
                ],
                [(0, "ananya", "👏")],
                {"ananya"},
            ),
            (
                "rohan",
                "priya",
                [
                    ("priya", "Rohan, can the /conversations/search endpoint return attachment file names in snippets?", 330, None),
                    ("rohan", "Already included! It searches both message text and attachment filenames.", 318, None),
                    ("priya", "Oh nice, that saves us an extra filter chip in the UI.", 308, None),
                ],
                [(1, "priya", "🔥")],
                set(),
            ),
            (
                "rohan",
                "vikram",
                [
                    ("vikram", "Rohan, I tuned the alert threshold for WebSocket reconnect spikes on the Mumbai node.", 340, None),
                    ("rohan", "Got it, thanks. I'll verify the staging logs right after the afternoon build.", 325, None),
                ],
                [(0, "rohan", "👍")],
                set(),
            ),
            (
                "rohan",
                "meera",
                [
                    ("meera", "Rohan, noticed a 409 response when re-adding an existing contact — is that expected?", 375, None),
                    ("rohan", "Yes, duplicate contacts return 409 with a friendly message so the client doesn't create duplicates.", 360, None),
                    ("meera", "Makes sense, updating the QA assertion to expect 409.", 350, None),
                ],
                [],
                set(),
            ),
            (
                "priya",
                "vikram",
                [
                    ("priya", "Vikram, are the static illustration assets cached with immutable headers on CDN?", 410, None),
                    ("vikram", "Yes, Next.js static chunks and illustrations have long-lived cache headers enabled.", 395, None),
                ],
                [(1, "priya", "👍")],
                set(),
            ),
            (
                "priya",
                "meera",
                [
                    ("meera", "Hi Priya, I verified the responsive drawer and attachment preview across Chrome and Edge.", 420, None),
                    ("priya", "Thanks for the quick turnaround, Meera! Ready to mark the UI ticket as verified?", 405, None),
                    ("meera", "Yes, marking it complete now and updating the v2.4 release tracker.", 392, None),
                ],
                [(2, "priya", "❤️")],
                {"priya"},
            ),
            (
                "vikram",
                "meera",
                [
                    ("meera", "Vikram, could you share the staging health check URL for our smoke test script?", 455, None),
                    ("vikram", "Sure — it's /health and returns {\"status\": \"ok\"} with HTTP 200.", 440, None),
                    ("meera", "Added it to the pre-deploy smoke suite. Thanks!", 430, None),
                ],
                [(1, "meera", "👍")],
                {"vikram"},
            ),
        ]

        for uname_a, uname_b, entries, reactions_spec, unread_set in direct_threads:
            user_a = users_by_username[uname_a]
            user_b = users_by_username[uname_b]
            conv = _find_direct_conversation(session, user_a.id, user_b.id)
            if conv is None:
                conv = Conversation(conversation_type="direct", created_by=user_a.id)
                session.add(conv)
                session.flush()
                session.add_all(
                    [
                        ConversationMember(conversation_id=conv.id, user_id=user_a.id),
                        ConversationMember(conversation_id=conv.id, user_id=user_b.id),
                    ]
                )
                session.flush()
            populate_thread(conv, [user_a, user_b], entries, reactions_spec, unread_set)

        # Professional groups
        group_specs: list[dict[str, object]] = [
            {
                "name": "Product & Engineering Sync",
                "admin": "aarav",
                "members": ["aarav", "ananya", "rohan", "priya", "vikram", "meera"],
                "entries": [
                    ("ananya", "Good morning team! Reminder that our sprint demo starts at 3:00 PM IST today.", 75, None),
                    ("priya", "Design walkthrough slides are ready. I'll cover the updated responsive chat layouts first.", 66, None),
                    ("rohan", "Backend API benchmarks and WebSocket delivery receipts are all green on staging.", 54, None),
                    ("vikram", "Deployment pipeline is healthy and monitoring dashboards are linked in the runbook.", 41, None),
                    ("meera", "Regression suite passed 100% — zero blocker defects open for v2.4.", 24, None),
                    ("aarav", "Great work everyone. Let's do a quick 10-minute dry run before the stakeholder call.", 11, 0),
                ],
                "reactions": [(4, "aarav", "🎉"), (4, "ananya", "👏"), (5, "priya", "👍")],
                "unread": {"ananya", "vikram", "meera"},
            },
            {
                "name": "Q4 Architecture & Release",
                "admin": "rohan",
                "members": ["aarav", "rohan", "vikram", "meera"],
                "entries": [
                    ("vikram", "Shared the updated infrastructure checklist for the Mumbai and Bengaluru regions.", 195, None),
                    ("rohan", "Reviewed the failover config. Automated database snapshots are scheduled every 6 hours.", 174, None),
                    ("meera", "Do we have a rollback window documented in case p95 latency spikes after cutover?", 150, None),
                    ("aarav", "Yes, Section 3 of the release runbook covers automated rollback within 90 seconds.", 138, 2),
                    ("vikram", "Confirmed — I'll trigger the canary rollout right after final sign-off.", 118, None),
                ],
                "reactions": [(3, "meera", "👍"), (4, "rohan", "🔥")],
                "unread": set(),
            },
            {
                "name": "Design & UX Guild",
                "admin": "priya",
                "members": ["priya", "ananya", "aarav", "meera"],
                "entries": [
                    ("priya", "Team, I've published the accessibility contrast audit for both light and dark themes.", 310, None),
                    ("ananya", "The updated status badges and unread pills are super clear to scan now.", 295, None),
                    ("meera", "Tested keyboard navigation across modals and settings — focus states look consistent.", 278, None),
                    ("priya", "Awesome. Let's finalize any copy tweaks here before locking the sprint assets.", 260, None),
                ],
                "reactions": [(0, "ananya", "❤️"), (2, "priya", "🙌")],
                "unread": set(),
            },
            {
                "name": "India Cloud & Infra Ops",
                "admin": "vikram",
                "members": ["vikram", "aarav", "rohan", "ananya"],
                "entries": [
                    ("vikram", "Render deployment hooks and health checks are verified across both frontend and API services.", 160, None),
                    ("rohan", "Added SQLite startup schema checks so rolling deploys upgrade cleanly.", 146, None),
                    ("ananya", "Great — this ensures client demos always launch with fresh team conversations.", 132, 1),
                    ("aarav", "Agreed. Let's monitor cold-start timings after today's deploy.", 120, None),
                ],
                "reactions": [(1, "vikram", "👍"), (3, "vikram", "🙌")],
                "unread": {"rohan"},
            },
        ]

        for group in group_specs:
            group_name = str(group["name"])
            admin_user = users_by_username[str(group["admin"])]
            member_users = [users_by_username[str(uname)] for uname in group["members"]]  # type: ignore[index]
            conv = (
                session.query(Conversation)
                .filter_by(conversation_type="group", name=group_name)
                .first()
            )
            if conv is None:
                conv = Conversation(
                    conversation_type="group",
                    name=group_name,
                    created_by=admin_user.id,
                )
                session.add(conv)
                session.flush()
                for member_user in member_users:
                    session.add(
                        ConversationMember(
                            conversation_id=conv.id,
                            user_id=member_user.id,
                            role="admin" if member_user.id == admin_user.id else "member",
                        )
                    )
                session.flush()
            populate_thread(
                conv,
                member_users,
                group["entries"],  # type: ignore[arg-type]
                group["reactions"],  # type: ignore[arg-type]
                group["unread"],  # type: ignore[arg-type]
            )

        try:
            session.commit()
            print("Sample Indian profiles, conversations, groups, replies, and reactions are ready.")
        except IntegrityError:
            session.rollback()
            print("Sample data already exists; nothing was added.")


if __name__ == "__main__":
    seed_database()
