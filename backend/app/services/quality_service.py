from collections import Counter
from datetime import datetime, timezone
import math
from sqlalchemy.orm import Session

from app.models.book import Book
from app.scraper.validator import normalize_isbn, validate_url
from app.schemas.quality import DataQualityResponse, DataQualitySummary, QualityIssueBook


def _inspect_book(book: Book, current_year: int) -> list[str]:
    """Return a list of human-readable quality issues for a single book."""
    issues: list[str] = []

    if not book.title or not book.title.strip():
        issues.append("Judul kosong")

    if not book.author or not book.author.strip():
        issues.append("Penulis kosong")

    if book.isbn is not None and normalize_isbn(book.isbn) is None:
        issues.append("Format ISBN tidak valid")

    if book.publication_year is None:
        issues.append("Tahun publikasi kosong")
    elif not (1400 <= book.publication_year <= current_year + 1):
        issues.append("Tahun publikasi tidak masuk akal")

    if not validate_url(book.source_url):
        issues.append("Source URL tidak valid")

    if book.cover_url is None:
        issues.append("Cover URL kosong")
    elif not validate_url(book.cover_url):
        issues.append("Cover URL tidak valid")

    return issues


def evaluate_data_quality(
    db: Session,
    issue_filter: str = "all",
    page: int = 1,
    page_size: int = 20,
) -> DataQualityResponse:
    """Audit all books in the database without modifying or deleting records."""
    books = db.query(Book).order_by(Book.id.desc()).all()
    current_year = datetime.now(timezone.utc).year

    # Detect potential duplicates by normalized (title, author)
    pair_counts = Counter(
        (
            (b.title or "").strip().lower(),
            (b.author or "").strip().lower(),
        )
        for b in books
        if (b.title or "").strip()
    )

    total_books = len(books)
    total_valid = 0
    total_incomplete = 0
    total_potential_duplicates = 0
    flagged: list[QualityIssueBook] = []

    for book in books:
        issues = _inspect_book(book, current_year)
        pair_key = (
            (book.title or "").strip().lower(),
            (book.author or "").strip().lower(),
        )
        is_dup = pair_counts[pair_key] > 1

        if issues:
            total_incomplete += 1
        if is_dup:
            total_potential_duplicates += 1
            issues.append("Kemungkinan duplikat (judul & penulis sama)")

        if not issues:
            total_valid += 1
            continue

        if issue_filter == "incomplete" and not (len(issues) > (1 if is_dup else 0)):
            continue
        if issue_filter == "duplicates" and not is_dup:
            continue

        flagged.append(
            QualityIssueBook(
                id=book.id,
                title=book.title,
                author=book.author,
                isbn=book.isbn,
                publication_year=book.publication_year,
                source_url=book.source_url,
                issues=issues,
                is_potential_duplicate=is_dup,
            )
        )

    quality_pct = round((total_valid / total_books) * 100, 1) if total_books > 0 else 100.0
    total_flagged = len(flagged)
    total_pages = max(1, math.ceil(total_flagged / page_size)) if total_flagged > 0 else 1
    offset = (page - 1) * page_size
    paginated_items = flagged[offset : offset + page_size]

    return DataQualityResponse(
        summary=DataQualitySummary(
            total_books=total_books,
            total_valid=total_valid,
            total_incomplete=total_incomplete,
            total_potential_duplicates=total_potential_duplicates,
            quality_percentage=quality_pct,
        ),
        items=paginated_items,
        total_flagged=total_flagged,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
