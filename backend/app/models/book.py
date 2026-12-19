from datetime import datetime
from sqlalchemy import DateTime, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base


class Book(Base):
    """Book metadata record collected from Open Library Telkom University."""

    __tablename__ = "books"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(500), nullable=False, index=True)
    author: Mapped[str | None] = mapped_column(String(300), nullable=True, index=True)
    # Nullable + unique: PostgreSQL allows multiple NULLs when a book has no ISBN
    isbn: Mapped[str | None] = mapped_column(String(32), nullable=True, unique=True, index=True)
    publisher: Mapped[str | None] = mapped_column(String(300), nullable=True)
    publication_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    category: Mapped[str | None] = mapped_column(String(200), nullable=True, index=True)
    subject: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Source URL acts as the fallback deduplication identifier when ISBN is missing
    source_url: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    availability_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="available", server_default="available"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
    last_scraped_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
