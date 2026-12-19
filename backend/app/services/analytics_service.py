from sqlalchemy import distinct, func
from sqlalchemy.orm import Session

from app.models.book import Book
from app.models.scrape_run import ScrapeRun
from app.schemas.analytics import (
    CollectionTrendPoint,
    DistributionBucket,
    LibraryAnalyticsResponse,
)


def compute_library_analytics(db: Session) -> LibraryAnalyticsResponse:
    """Compute real-time catalog analytics directly from PostgreSQL tables."""
    total_books = db.query(func.count(Book.id)).scalar() or 0
    total_authors = (
        db.query(func.count(distinct(Book.author)))
        .filter(Book.author.isnot(None))
        .scalar()
        or 0
    )
    total_publishers = (
        db.query(func.count(distinct(Book.publisher)))
        .filter(Book.publisher.isnot(None))
        .scalar()
        or 0
    )

    year_rows = (
        db.query(Book.publication_year, func.count(Book.id))
        .filter(Book.publication_year.isnot(None))
        .group_by(Book.publication_year)
        .order_by(Book.publication_year.asc())
        .all()
    )
    by_year = [DistributionBucket(label=str(y), count=c) for y, c in year_rows]

    author_rows = (
        db.query(Book.author, func.count(Book.id))
        .filter(Book.author.isnot(None))
        .group_by(Book.author)
        .order_by(func.count(Book.id).desc(), Book.author.asc())
        .limit(10)
        .all()
    )
    by_author = [DistributionBucket(label=a, count=c) for a, c in author_rows]

    cat_rows = (
        db.query(Book.category, func.count(Book.id))
        .filter(Book.category.isnot(None))
        .group_by(Book.category)
        .order_by(func.count(Book.id).desc())
        .all()
    )
    by_category = [DistributionBucket(label=cat, count=c) for cat, c in cat_rows]

    pub_rows = (
        db.query(Book.publisher, func.count(Book.id))
        .filter(Book.publisher.isnot(None))
        .group_by(Book.publisher)
        .order_by(func.count(Book.id).desc(), Book.publisher.asc())
        .limit(10)
        .all()
    )
    by_publisher = [DistributionBucket(label=p, count=c) for p, c in pub_rows]

    # Collection growth trend based on completed/stopped scrape runs
    runs = (
        db.query(ScrapeRun)
        .filter(ScrapeRun.new_records > 0)
        .order_by(ScrapeRun.started_at.asc(), ScrapeRun.id.asc())
        .all()
    )
    trend: list[CollectionTrendPoint] = []
    cumulative = 0
    for run in runs:
        cumulative += run.new_records
        label = run.started_at.strftime("%d %b %H:%M") if run.started_at else f"Run #{run.id}"
        trend.append(
            CollectionTrendPoint(
                label=label,
                new_books=run.new_records,
                cumulative_books=cumulative,
            )
        )

    return LibraryAnalyticsResponse(
        total_books=total_books,
        total_authors=total_authors,
        total_publishers=total_publishers,
        by_year=by_year,
        by_author=by_author,
        by_category=by_category,
        by_publisher=by_publisher,
        collection_trend=trend,
    )
