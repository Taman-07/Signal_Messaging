# Signal Messaging App

A Signal-inspired full-stack messaging application built for the **Secure Messaging Platform (Signal Clone)** SDE assignment. It demonstrates account onboarding, contact management, direct and group chats, real-time messaging, delivery/read indicators, presence, attachments, emoji, and privacy and appearance settings.

> This is an educational demo. Phone verification and end-to-end encryption are simulated; do not use it to send sensitive information.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Quick start on Windows](#quick-start-on-windows)
- [Demo accounts](#demo-accounts)
- [Architecture](#architecture)
- [Database design](#database-design)
- [API overview](#api-overview)
- [Real-time events](#real-time-events)
- [Assumptions and limitations](#assumptions-and-limitations)
- [Assignment checklist](#assignment-checklist)

## Features

### Authentication and profile

- Register or sign in with a phone number or username.
- Verify with a fixed demo OTP; no SMS is sent.
- Create and edit a display name, username, About text, and avatar URL.
- Keep a seven-day session in an HTTP-only cookie and log out.

### Contacts and conversations

- Add an existing account by phone number or username.
- Find conversations and contacts with search; search messages inside an open chat.
- View recent conversations sorted by activity, last-message previews, and unread counts.
- Start one-to-one chats and create named groups.
- View group members; admins can add contacts and remove non-admin members.
- Right-click a conversation to clear its existing messages from your own view and remove it from your chat list; other participants' history is preserved.
- You can delete the conversation too.

### Messaging and presence

- Send and receive text messages live over WebSockets; messages persist in SQLite.
- See local message times, typing indicators, online/last-seen status, and unread counts.
- See a clock while sending, one check when sent, two gray checks when delivered, and two blue checks when read.
- Choose emoji from the chat composer; emojis are stored as regular Unicode message text.
- Attach one JPG, JPEG, PNG, GIF, WebP, PDF, or TXT file to a message. Files are limited to 10 MB and can be opened only by current members of that conversation.
- Receive browser desktop notifications when enabled, browser permission is granted, and the app tab is in the background. Clicking a notification opens its conversation.

### Settings and interface

- Configure online/last-seen visibility, read receipts, desktop notifications, and light/dark appearance.
- Review local message storage usage and download a JSON export of profile and chat history.
- Use responsive chat, contacts, groups, profile, and settings views inspired by Signal.
- Voice and video call controls are visible placeholders; they do not connect calls.

### Optional assignment features

The assignment lists these as optional enhancements. This table shows what this project currently provides:

| Optional feature | Status | What is included |
|---|---|---|
| File attachments | Implemented | Send one JPG, JPEG, PNG, GIF, WebP, PDF, or TXT file per message, optionally with a caption. Maximum file size is 10 MB. |
| Emoji | Implemented | Insert emoji in the message composer; emoji are sent as regular Unicode text. |
| Dark mode | Implemented | Choose light or dark appearance in settings. |
| Responsive layout | Implemented | Chat, contacts, groups, profile, and settings adapt to smaller screens. |
| Message reactions | Not implemented | Messages cannot yet be reacted to with emoji. |
| Reply or quoted messages | Not implemented | Messages cannot yet quote or reply to a specific earlier message. |
| Disappearing messages | Not implemented | Messages do not automatically expire or delete after a timer. |
| Keyboard shortcuts | Not implemented | No custom messaging shortcuts are currently provided. |

These optional items are enhancements; the required messaging, contacts, groups, and account flows are documented above.

## Technology

| Layer | Technology | What it does here |
|---|---|---|
| Frontend | Next.js 16, React 19, TypeScript | Renders the web app and provides interactive screens and state. |
| Backend | Python, FastAPI | Implements authentication, contacts, conversations, settings, and file/message APIs. |
| Database | SQLite, SQLAlchemy 2 | Persists accounts, sessions, preferences, contacts, memberships, messages, receipts, and attachment metadata. |
| Live updates | FastAPI WebSockets | Delivers new messages, presence, typing, group updates, and receipt changes to connected browsers. |
| File storage | Local files under `backend/uploads/` | Stores uploaded attachments; metadata and message links are stored in SQLite. |

## Quick start on Windows

### Prerequisites

- Python 3.10 or newer.
- Node.js 20.9 or newer and npm.
- PowerShell.

Open two PowerShell terminals from the project folder.

### 1. Install and start the backend

In the first terminal:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

If PowerShell blocks virtual-environment activation, allow it for this terminal only, then activate again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

The API is at `http://127.0.0.1:8000`. Interactive API documentation is at `http://127.0.0.1:8000/docs`; the health endpoint is `http://127.0.0.1:8000/health`.

### 2. Install and start the frontend

In the second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` or `http://127.0.0.1:3000`. The backend allows both local origins. The frontend development config also permits the local hostnames `127.0.0.1` and `192.168.1.6` for Next.js development resources. If your LAN IP changes, update `frontend/next.config.js`; the backend CORS settings may also need an origin entry before using the app from another device.

Stop either server with **Ctrl+C** in its terminal. Keep the backend and frontend running in separate terminals while using the app.

### Optional: point the frontend at a different backend URL

The frontend defaults to port `8000` on the hostname used to open the page. To override it, create `frontend/.env.local`:

```text
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Restart the Next.js development server after changing this value. If the frontend origin is not `localhost:3000` or `127.0.0.1:3000`, add that origin to the CORS allowlist in `backend/app/main.py` as well.

### Seed behavior

`python -m app.seed` creates sample data only when the database has no users. It is safe to run again, but it will not reset or overwrite an existing database. The backend creates missing database tables at startup.

## Demo accounts

Run the seed command, then sign in with one of these usernames and the demo OTP `123456`:

| Username | Display name | Phone number |
|---|---|---|
| `alice` | Alice Morgan | `+10000000001` |
| `isha` | Isha | `+1234567890` |
| `priya` | Priya | `+91 9000000001` |
| `aarav` | Aarav Sharma | `+91 9000000002` |

The same OTP is used for registration. The OTP is returned by the demo API and shown in the UI; it does not verify ownership of a real phone number.

## Architecture

```text
Browser (Next.js / React)
  ├── HTTP + session cookie ──────> FastAPI routes ──────> SQLAlchemy ──────> SQLite
  ├── WebSocket /ws ──────────────> FastAPI live updates
  └── Attachment requests ────────> Authorized FastAPI routes ──> backend/uploads/
```

### Source layout

```text
frontend/
  src/app/page.tsx          Onboarding, login, and session restoration
  src/app/messenger.tsx     Chat, contacts, groups, settings, and live UI
  src/app/globals.css       Layout, responsive styling, and themes
  next.config.js            Allowed local development origins

backend/
  app/main.py               FastAPI app, CORS, table initialization, and routers
  app/auth.py               Demo OTP, sessions, login, registration, and profile
  app/contacts.py           Contact lookup and management
  app/chat.py               Conversation, message, group, and attachment routes
  app/realtime.py           Authenticated WebSocket and live events
  app/preferences.py        Preferences, storage summary, and JSON export
  app/models.py             SQLAlchemy database models
  app/database.py           SQLite engine and session factory
  app/seed.py               Idempotent sample data creation
```

## Database design

The SQLite database file is `backend/signal.db`. SQLAlchemy creates tables from the models when the backend starts. Timestamps are written in UTC and formatted in the viewer's local timezone by the frontend.

```mermaid
erDiagram
    USERS ||--o{ USER_SESSIONS : authenticates
    USERS ||--o| USER_PREFERENCES : configures
    USERS ||--o{ CONTACTS : owns
    USERS ||--o{ CONTACTS : is_saved_as
    USERS ||--o{ CONVERSATION_MEMBERS : joins
    CONVERSATIONS ||--o{ CONVERSATION_MEMBERS : contains
    USERS ||--o{ MESSAGES : sends
    CONVERSATIONS ||--o{ MESSAGES : has
    MESSAGES ||--o{ MESSAGE_RECEIPTS : tracks
    USERS ||--o{ MESSAGE_RECEIPTS : receives
    MESSAGES ||--o| MESSAGE_ATTACHMENTS : may_include
    USERS ||--o{ HIDDEN_CONVERSATIONS : hides
    CONVERSATIONS ||--o{ HIDDEN_CONVERSATIONS : hidden_from
    USERS ||--o{ CONVERSATION_HISTORY_CLEARS : clears_for
    CONVERSATIONS ||--o{ CONVERSATION_HISTORY_CLEARS : cleared_for
```

| Table | Purpose and important fields |
|---|---|
| `users` | Account identity and profile: unique username/phone, display name, avatar, About, and last-seen timestamp. |
| `user_sessions` | Hashed session token, account ID, creation time, and expiry. The raw token is kept in an HTTP-only browser cookie. |
| `user_preferences` | One row per user for online visibility, read receipts, notification options, and theme. |
| `contacts` | Directed saved-contact relationship between two users; duplicate pairs and self-contact are prevented. |
| `conversations` | Direct or group conversation, optional name/avatar, creator, and creation time. |
| `conversation_members` | Composite `(conversation_id, user_id)` membership key, role, join time, and last-read message pointer. |
| `messages` | Conversation, sender, text/caption body, and UTC creation time. |
| `message_receipts` | Composite `(message_id, user_id)` receipt row with delivered and read timestamps. |
| `message_attachments` | One optional attachment per message: generated storage key, original display name, content type, and byte size. The file itself is on disk under `backend/uploads/`. |
| `hidden_conversations` | Chats hidden from a particular user's conversation list until a new message or that user starts the conversation again. |
| `conversation_history_clears` | Per-user clear marker. Messages up to the saved ID stay hidden from that user's chat, search, and export while remaining available to other participants. |

Contacts are directional: adding a person to your contacts does not automatically add you to their list. Group membership is shared and stored in `conversation_members`. The creator is the group admin; other members have the `member` role.

## API overview

Base URL for local development: `http://127.0.0.1:8000`. The browser uses the `signal_session` HTTP-only cookie for authenticated routes. Most API routes require a valid session; OTP request, OTP verification, registration, logout, and health check are public. The WebSocket handshake separately validates the session cookie.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Backend health check. |
| `POST` | `/auth/request-otp` | Validate an identifier and return the fixed demo code. |
| `POST` | `/auth/verify-otp` | Sign in an existing account or indicate registration is needed. |
| `POST` | `/auth/register` | Create a profile and session using the demo OTP. |
| `GET` | `/auth/me` | Return the current profile. |
| `PATCH` | `/auth/me` | Update display name, username, About, or avatar URL. |
| `POST` | `/auth/logout` | End the session and clear the cookie. |
| `GET`, `POST` | `/contacts` | List saved contacts or add a contact by username/phone. |
| `GET` | `/conversations` | List the current user's conversations and unread counts. |
| `DELETE` | `/conversations/{id}` | Hide the chat from the current user's list and clear their view of messages up to deletion time; shared history remains available to other participants. New messages can reopen the chat without restoring the cleared history. |
| `POST` | `/conversations/direct` | Start or reopen a direct chat with a saved contact. |
| `POST` | `/conversations/groups` | Create a named group; creator becomes admin. |
| `GET` | `/conversations/{id}/messages` | Load history and mark eligible messages read. |
| `POST` | `/conversations/{id}/messages` | Send a text message. JSON body: `{ "body": "Hello" }`. |
| `GET` | `/conversations/{id}/members` | View group members. |
| `POST` | `/conversations/{id}/members` | Admin adds contact IDs. JSON body: `{ "member_ids": [2, 3] }`. |
| `DELETE` | `/conversations/{id}/members/{user_id}` | Admin removes a non-admin member. |
| `POST` | `/conversations/{id}/attachments` | Send a multipart form attachment with `file` and optional `caption` fields. |
| `GET` | `/conversations/{id}/messages/{message_id}/attachment` | Retrieve an attachment after checking conversation membership. |
| `GET`, `PATCH` | `/settings/preferences` | Read or update privacy, notification, and theme settings. |
| `GET` | `/settings/storage` | Return counts and estimated message/attachment storage size. |
| `GET` | `/settings/export` | Export profile and conversation history as JSON. |
| WebSocket | `/ws` | Authenticated live messages, presence, typing, and receipts. |

FastAPI's interactive route documentation is available at `/docs` when the backend is running.

## Real-time events

The frontend connects to `/ws` using the same session cookie as HTTP. The backend sends events such as:

- `presence_snapshot` and `presence` for online and last-seen status.
- `message` for new text or attachment messages.
- `typing` for temporary typing indicators.
- `delivery_receipt` and `read_receipt` for sent-message status changes.
- `group_members_changed` and `conversation_removed` after member controls are used.

Receipt state is calculated from the database: a message is delivered when all current recipients have a delivery timestamp, and read when all current recipients have a read timestamp. For a group, the sender sees the aggregate state across recipients.

## Assumptions and limitations

- **Demo authentication:** The OTP is fixed at `123456`; no SMS provider or phone ownership verification is used.
- **Encryption:** The interface states that encryption is simulated. Messages and files are not protected by Signal's end-to-end encryption protocol.
- **Local storage:** SQLite and attachments live on the backend filesystem. A deployment needs persistent database and file storage; ephemeral hosting storage can lose uploaded files.
- **Attachment limits:** One file per message; accepted types are JPG/JPEG, PNG, GIF, WebP, PDF, and TXT, up to 10 MB. Upload uses `python-multipart`, which is included in `backend/requirements.txt`.
- **Group administration:** The creator is admin. Admins may add contacts and remove non-admin members; admin transfer and admin self-removal are not implemented.
- **Calls and other Signal services:** Voice/video calling controls are placeholders. Stories and linked devices are not implemented.
- **Optional assignment bonuses:** Emoji insertion, dark mode, and responsive layouts are included. Reactions, reply/quoted messages, disappearing messages, and keyboard shortcuts are not included. Attachments are included with the limits above.
- **Design:** The interface is Signal-inspired and follows its chat patterns and blue/white visual direction; it is an original implementation rather than a pixel-perfect copy.
- **Production hardening:** The local cookie is configured for HTTP development (`secure=False`) and the fixed OTP is intentionally insecure. Use HTTPS, secure cookies, a real verification provider, stricter deployment CORS, and appropriate persistent storage before any public deployment.

## Assignment checklist

| Assignment area | Implementation |
|---|---|
| Authentication / onboarding | Mocked OTP, registration, login, logout, profile, and session persistence. |
| Contacts / conversation list | Contacts, search, sorting, previews, unread counts, and presence. |
| One-to-one messaging | Persistent real-time messages, timestamps, typing, delivery and read states. |
| Group messaging | Persistent groups and messages, member list, and admin add/remove controls. |
| Signal experience | Responsive chat layout, search, forms, notifications, and settings. |
| Mocked sections | Encryption is explicitly simulated; call buttons are placeholders. |
| Optional features | Attachments, emoji insertion, dark mode, and responsive layout are implemented; other optional items are listed above. |
| Required documentation | Setup, stack, architecture, database schema, APIs, and assumptions are documented in this file. |

## Submission items

The source repository and hosted demo URL must be supplied as part of assignment submission. This README does not claim a public repository or deployed URL; add those links here after publishing and deploying the app.
