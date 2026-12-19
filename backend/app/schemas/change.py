from datetime import datetime
from pydantic import BaseModel


class BookChangeRead(BaseModel):
    """Single detected change event with associated book metadata."""

    id: int
    book_id: int
    book_title: str
    book_source_url: str
    availability_status: str
    scrape_run_id: int | None = None
    change_type: str
    field_name: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    verified: bool
    detected_at: datetime


class BookChangeSummary(BaseModel):
    """Counts of detected change types."""

    new_count: int
    updated_count: int
    missing_count: int
    unverified_count: int


class BookChangesResponse(BaseModel):
    """Paginated change detection feed plus summary counts."""

    summary: BookChangeSummary
    items: list[BookChangeRead]
    total: int
    page: int
    page_size: int
    total_pages: int
