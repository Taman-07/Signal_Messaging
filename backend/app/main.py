"""Create the FastAPI application and connect its routes."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models
from app.auth import router as auth_router
from app.chat import router as chat_router
from app.database import ensure_schema_columns, engine
from app.contacts import router as contacts_router
from app.realtime import router as realtime_router
from app.preferences import router as preferences_router
from app.seed import seed_database


# Importing models registers their tables; create them when the backend starts.
models.Base.metadata.create_all(bind=engine)
ensure_schema_columns(engine)
seed_database()

app = FastAPI(title="Signal Messaging App API")

# Allow the local Next.js site to send requests that include the session cookie.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://signal-messaging-frontend.onrender.com"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(chat_router)
app.include_router(contacts_router)
app.include_router(realtime_router)
app.include_router(preferences_router)


@app.get("/health")
def health_check() -> dict[str, str]:
    """A small endpoint to confirm that the backend process is running."""
    return {"status": "ok"}
