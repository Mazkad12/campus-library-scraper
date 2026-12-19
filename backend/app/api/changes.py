from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.database.session import get_db
from app.schemas.change import BookChangesResponse
from app.services.change_service import (
    list_book_changes,
    verify_book_availability,
    verify_change_record,
)

router = APIRouter(prefix="/api/changes", tags=["changes"])


@router.get("", response_model=BookChangesResponse)
def get_changes(
    change_type: Literal["all", "new", "updated", "missing"] = Query(default="all"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Return detected book changes (new, updated, missing) ordered newest first."""
    return list_book_changes(
        db=db,
        change_type=change_type,
        page=page,
        page_size=page_size,
    )


@router.post("/{change_id}/verify")
def mark_change_verified(change_id: int, db: Session = Depends(get_db)):
    """Mark a change event as verified by an administrator."""
    change = verify_change_record(db, change_id)
    if not change:
        raise HTTPException(status_code=404, detail="Change record not found.")
    return {"id": change.id, "verified": change.verified}


@router.post("/books/{book_id}/check-availability")
def check_book_availability(book_id: int, db: Session = Depends(get_db)):
    """Verify a single book's source_url availability without deleting records."""
    if not settings.scraper_enabled:
        raise HTTPException(
            status_code=400,
            detail="Live URL verification is disabled (SCRAPER_ENABLED=false).",
        )
    try:
        book, status_code = verify_book_availability(db, book_id)
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Request failed: {exc}") from exc

    if not book:
        raise HTTPException(status_code=404, detail="Book not found.")
    return {
        "book_id": book.id,
        "availability_status": book.availability_status,
        "http_status": status_code,
    }
