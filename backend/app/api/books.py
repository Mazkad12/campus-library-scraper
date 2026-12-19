import math
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.book import BookFiltersResponse, BookListResponse, BookRead
from app.services.book_service import get_book_by_id, get_book_filters, list_books

router = APIRouter(prefix="/api/books", tags=["books"])


@router.get("", response_model=BookListResponse)
def get_books(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    category: str | None = Query(default=None),
    topic: str | None = Query(default=None),
    isbn: str | None = Query(default=None),
    year_from: int | None = Query(default=None, ge=1400, le=2100),
    year_to: int | None = Query(default=None, ge=1400, le=2100),
    sort_by: Literal["created_at", "title", "publication_year"] = Query(default="created_at"),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    db: Session = Depends(get_db),
):
    """Return paginated book records with multi-criteria filters and sorting."""
    items, total, total_authors = list_books(
        db=db,
        page=page,
        page_size=page_size,
        category=category,
        topic=topic,
        isbn=isbn,
        year_from=year_from,
        year_to=year_to,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    return BookListResponse(
        items=items,
        total=total,
        total_authors=total_authors,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/filters", response_model=BookFiltersResponse)
def get_filters(db: Session = Depends(get_db)):
    """Return distinct categories and subjects for UI filter controls."""
    categories, subjects = get_book_filters(db)
    return BookFiltersResponse(categories=categories, subjects=subjects)


@router.get("/search", response_model=BookListResponse)
def search_books(
    q: str = Query(default="", min_length=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    category: str | None = Query(default=None),
    topic: str | None = Query(default=None),
    isbn: str | None = Query(default=None),
    year_from: int | None = Query(default=None, ge=1400, le=2100),
    year_to: int | None = Query(default=None, ge=1400, le=2100),
    sort_by: Literal["created_at", "title", "publication_year"] = Query(default="created_at"),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    db: Session = Depends(get_db),
):
    """Search books by title, author, or ISBN with multi-criteria filters and sorting."""
    items, total, total_authors = list_books(
        db=db,
        page=page,
        page_size=page_size,
        query=q,
        category=category,
        topic=topic,
        isbn=isbn,
        year_from=year_from,
        year_to=year_to,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    return BookListResponse(
        items=items,
        total=total,
        total_authors=total_authors,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{book_id}", response_model=BookRead)
def get_book_detail(book_id: int, db: Session = Depends(get_db)):
    """Return metadata details for a single book."""
    book = get_book_by_id(db, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found.")
    return book
