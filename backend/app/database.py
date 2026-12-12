"""Create the SQLite database connection and reusable session factory."""

from pathlib import Path

from sqlalchemy import create_engine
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
