import math
import httpx
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.models.book import Book
from app.models.book_change import BookChange
from app.schemas.change import BookChangeRead, BookChangesResponse, BookChangeSummary


def list_book_changes(
    db: Session,
    change_type: str = "all",
    page: int = 1,
    page_size: int = 20,
) -> BookChangesResponse:
    """Return change history counts and paginated change records."""
    counts = dict(
        db.query(BookChange.change_type, func.count(BookChange.id))
        .group_by(BookChange.change_type)
        .all()
    )
    unverified_count = (
        db.query(func.count(BookChange.id))
        .filter(BookChange.verified.is_(False))
        .scalar()
        or 0
    )

    query = db.query(BookChange, Book).join(Book, BookChange.book_id == Book.id)
    if change_type in ("new", "updated", "missing"):
        query = query.filter(BookChange.change_type == change_type)

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    offset = (page - 1) * page_size

    rows = (
        query.order_by(BookChange.detected_at.desc(), BookChange.id.desc())
        .offset(offset)
        .limit(page_size)
        .all()
    )

    items = [
        BookChangeRead(
            id=change.id,
            book_id=book.id,
            book_title=book.title,
            book_source_url=book.source_url,
            availability_status=book.availability_status,
            scrape_run_id=change.scrape_run_id,
            change_type=change.change_type,
            field_name=change.field_name,
            old_value=change.old_value,
            new_value=change.new_value,
            verified=change.verified,
            detected_at=change.detected_at,
        )
        for change, book in rows
    ]

    return BookChangesResponse(
        summary=BookChangeSummary(
            new_count=counts.get("new", 0),
            updated_count=counts.get("updated", 0),
            missing_count=counts.get("missing", 0),
            unverified_count=unverified_count,
        ),
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def verify_change_record(db: Session, change_id: int) -> BookChange | None:
    """Mark a detected change as reviewed/verified."""
    change = db.query(BookChange).filter(BookChange.id == change_id).first()
    if not change:
        return None
    change.verified = True
    db.commit()
    db.refresh(change)
    return change


def verify_book_availability(
    db: Session,
    book_id: int,
    client: httpx.Client | None = None,
) -> tuple[Book | None, int | None]:
    """Check whether a book's source_url still responds or is missing (404/410)."""
    book = db.query(Book).filter(Book.id == book_id).first()
    if not book:
        return None, None

    own_client = client is None
    if own_client:
        client = httpx.Client(
            headers={"User-Agent": settings.scraper_user_agent},
            timeout=settings.scraper_request_timeout_seconds,
            follow_redirects=True,
        )

    try:
        response = client.get(book.source_url)
        status_code = response.status_code
        new_status = "possibly_unavailable" if status_code in (404, 410) else "available"
        if book.availability_status != new_status:
            db.add(
                BookChange(
                    book_id=book.id,
                    change_type="missing" if new_status == "possibly_unavailable" else "updated",
                    field_name="availability_status",
                    old_value=book.availability_status,
                    new_value=new_status,
                    verified=False,
                )
            )
            book.availability_status = new_status
            db.commit()
            db.refresh(book)
        return book, status_code
    finally:
        if own_client and client is not None:
            client.close()
