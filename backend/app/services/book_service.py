from datetime import datetime, timezone
from sqlalchemy import distinct, func, or_
from sqlalchemy.orm import Session

from app.models.book import Book
from app.models.book_change import BookChange
from app.scraper.validator import ValidatedBookData

TOPIC_ALIASES: dict[str, list[str]] = {
    "informatika": [
        "informatika",
        "informasi",
        "software",
        "komputer",
        "web",
        "aplikasi",
        "algoritma",
        "data",
    ],
    "dkv": [
        "dkv",
        "desain",
        "komunikasi visual",
        "visual",
        "grafis",
        "multimedia",
        "animasi",
        "branding",
    ],
    "psikologi": [
        "psikologi",
        "psychology",
        "perilaku",
        "persepsi",
        "motivasi",
        "behaviour",
        "mental",
    ],
    "telekomunikasi": [
        "telekomunikasi",
        "telecommunications",
        "telkom",
        "switching",
        "gsm",
        "selular",
        "jaringan",
        "sinyal",
    ],
    "manajemen": [
        "manajemen",
        "management",
        "pemasaran",
        "konsumen",
        "karyawan",
        "kinerja",
        "persediaan",
        "bisnis",
    ],
    "software": [
        "software",
        "architecture",
        "aplikasi",
        "web",
        "sistem",
    ],
}


_TRACKED_CHANGE_FIELDS = (
    "title",
    "author",
    "isbn",
    "publisher",
    "publication_year",
    "category",
    "subject",
    "cover_url",
)


def save_books_to_db(
    db: Session,
    books: list[ValidatedBookData],
    scrape_run_id: int | None = None,
) -> tuple[int, int]:
    """Insert or update validated books and record metadata change history."""
    new_count = 0
    dup_count = 0
    now = datetime.now(timezone.utc)

    for item in books:
        filters = [Book.source_url == item.source_url]
        if item.isbn:
            filters.append(Book.isbn == item.isbn)

        existing = db.query(Book).filter(or_(*filters)).first()
        if existing:
            dup_count += 1
            for field in _TRACKED_CHANGE_FIELDS:
                old_val = getattr(existing, field)
                new_val = getattr(item, field)
                if old_val != new_val:
                    db.add(
                        BookChange(
                            book_id=existing.id,
                            scrape_run_id=scrape_run_id,
                            change_type="updated",
                            field_name=field,
                            old_value=str(old_val) if old_val is not None else None,
                            new_value=str(new_val) if new_val is not None else None,
                        )
                    )
                    setattr(existing, field, new_val)

            if existing.availability_status != "available":
                db.add(
                    BookChange(
                        book_id=existing.id,
                        scrape_run_id=scrape_run_id,
                        change_type="updated",
                        field_name="availability_status",
                        old_value=existing.availability_status,
                        new_value="available",
                    )
                )
                existing.availability_status = "available"

            existing.last_scraped_at = now
        else:
            new_count += 1
            new_book = Book(
                title=item.title,
                author=item.author,
                isbn=item.isbn,
                publisher=item.publisher,
                publication_year=item.publication_year,
                category=item.category,
                subject=item.subject,
                cover_url=item.cover_url,
                source_url=item.source_url,
                availability_status="available",
                last_scraped_at=now,
            )
            db.add(new_book)
            db.flush()
            db.add(
                BookChange(
                    book_id=new_book.id,
                    scrape_run_id=scrape_run_id,
                    change_type="new",
                    field_name="title",
                    old_value=None,
                    new_value=item.title,
                )
            )

    db.commit()
    return new_count, dup_count


def list_books(
    db: Session,
    page: int = 1,
    page_size: int = 12,
    query: str | None = None,
    category: str | None = None,
    topic: str | None = None,
    isbn: str | None = None,
    year_from: int | None = None,
    year_to: int | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> tuple[list[Book], int, int]:
    """Return paginated books with multi-criteria search, filtering, and sorting."""
    base_query = db.query(Book)

    if query and query.strip():
        pattern = f"%{query.strip()}%"
        base_query = base_query.filter(
            or_(
                Book.title.ilike(pattern),
                Book.author.ilike(pattern),
                Book.isbn.ilike(pattern),
            )
        )

    if isbn and isbn.strip():
        base_query = base_query.filter(Book.isbn.ilike(f"%{isbn.strip()}%"))

    if category and category.strip():
        base_query = base_query.filter(Book.category.ilike(category.strip()))

    if year_from is not None:
        base_query = base_query.filter(Book.publication_year >= year_from)

    if year_to is not None:
        base_query = base_query.filter(Book.publication_year <= year_to)

    if topic and topic.strip():
        normalized_topic = topic.strip().lower()
        keywords = TOPIC_ALIASES.get(normalized_topic, [topic.strip()])
        topic_clauses = []
        for kw in keywords:
            pattern = f"%{kw}%"
            topic_clauses.extend(
                [
                    Book.subject.ilike(pattern),
                    Book.title.ilike(pattern),
                    Book.category.ilike(pattern),
                    Book.publisher.ilike(pattern),
                ]
            )
        base_query = base_query.filter(or_(*topic_clauses))

    total = base_query.count()
    total_authors = (
        db.query(func.count(distinct(Book.author)))
        .filter(Book.author.isnot(None))
        .scalar()
        or 0
    )

    sort_column_map = {
        "title": Book.title,
        "publication_year": Book.publication_year,
        "created_at": Book.created_at,
    }
    sort_col = sort_column_map.get(sort_by, Book.created_at)
    order_clause = sort_col.asc() if sort_order == "asc" else sort_col.desc()

    offset = (page - 1) * page_size
    items = (
        base_query.order_by(order_clause, Book.id.desc())
        .offset(offset)
        .limit(page_size)
        .all()
    )
    return items, total, total_authors


def get_book_by_id(db: Session, book_id: int) -> Book | None:
    """Fetch a single book by primary key."""
    return db.query(Book).filter(Book.id == book_id).first()


def get_book_filters(db: Session) -> tuple[list[str], list[str]]:
    """Return sorted distinct categories and subject keywords from indexed books."""
    cat_rows = (
        db.query(distinct(Book.category))
        .filter(Book.category.isnot(None))
        .order_by(Book.category.asc())
        .all()
    )
    categories = [row[0] for row in cat_rows if row[0]]

    subj_rows = db.query(Book.subject).filter(Book.subject.isnot(None)).all()
    subject_set: set[str] = set()
    for (raw_subj,) in subj_rows:
        for part in str(raw_subj).split(","):
            cleaned = part.strip()
            if cleaned:
                subject_set.add(cleaned)

    return categories, sorted(subject_set)
