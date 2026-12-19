from collections.abc import Generator
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def _build_engine():
    connect_args = {}
    if settings.database_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
    elif settings.database_url.startswith("postgresql"):
        connect_args["connect_timeout"] = 3
    return create_engine(
        settings.database_url,
        echo=settings.debug and settings.app_env == "development",
        pool_pre_ping=True,
        connect_args=connect_args,
    )


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and ensure it closes cleanly."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create database tables if they do not exist and apply lightweight column additions."""
    # Import models so SQLAlchemy registers their metadata before create_all
    from app.models import book, book_change, scrape_run  # noqa: F401

    Base.metadata.create_all(bind=engine)

    # Ensure newly added optional columns exist on pre-existing tables
    inspector = inspect(engine)
    if "books" in inspector.get_table_names():
        columns = {col["name"] for col in inspector.get_columns("books")}
        if "subject" not in columns:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE books ADD COLUMN subject TEXT"))
        if "availability_status" not in columns:
            with engine.begin() as conn:
                conn.execute(
                    text(
                        "ALTER TABLE books ADD COLUMN availability_status VARCHAR(32) NOT NULL DEFAULT 'available'"
                    )
                )
