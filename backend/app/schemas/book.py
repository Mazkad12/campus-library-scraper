from datetime import datetime
from pydantic import BaseModel, ConfigDict


class BookRead(BaseModel):
    """Public book representation returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    author: str | None = None
    isbn: str | None = None
    publisher: str | None = None
    publication_year: int | None = None
    category: str | None = None
    subject: str | None = None
    cover_url: str | None = None
    source_url: str
    created_at: datetime
    updated_at: datetime
    last_scraped_at: datetime | None = None


class BookListResponse(BaseModel):
    """Paginated book catalog response with summary counts."""

    items: list[BookRead]
    total: int
    total_authors: int
    page: int
    page_size: int
    total_pages: int


class BookFiltersResponse(BaseModel):
    """Available filter values derived from indexed books."""

    categories: list[str]
    subjects: list[str]
