"""Create the SQLite database connection and reusable session factory."""

from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker


# Keep the database file in the backend folder, regardless of the run directory.
DATABASE_FILE = Path(__file__).resolve().parents[1] / "signal.db"
DATABASE_URL = f"sqlite:///{DATABASE_FILE.as_posix()}"

# SQLite normally limits a connection to one thread. FastAPI can use more than one.
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)


class Base(DeclarativeBase):
    """Base class that gives SQLAlchemy models table-mapping behavior."""


# Each request or script can open its own session to talk to the database.
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    expire_on_commit=False,
)


def ensure_schema_columns(target_engine=None) -> None:
    """Add new nullable columns to existing SQLite tables if they were created earlier."""
    db_engine = target_engine or engine
    with db_engine.begin() as connection:
        tables = {
            row[0]
            for row in connection.execute(
                text("SELECT name FROM sqlite_master WHERE type='table'")
            ).fetchall()
        }
        if "messages" in tables:
            columns = {
                row[1]
                for row in connection.execute(text("PRAGMA table_info(messages)")).fetchall()
            }
            if "reply_to_message_id" not in columns:
                connection.execute(
                    text("ALTER TABLE messages ADD COLUMN reply_to_message_id INTEGER REFERENCES messages(id)")
                )
            if "deleted_for_everyone_at" not in columns:
                connection.execute(
                    text("ALTER TABLE messages ADD COLUMN deleted_for_everyone_at DATETIME")
                )
