import argparse
from datetime import datetime, timezone
import json
import sys

from app.config import settings
from app.database.session import SessionLocal, init_db
from app.models.book import Book
from app.models.scrape_run import ScrapeRun
from app.scraper.crawler import ResponsibleCrawler
from app.services.book_service import save_books_to_db


def _persist_cli_books(books) -> tuple[int, int]:
    init_db()
    db = SessionLocal()
    try:
        return save_books_to_db(db, books)
    finally:
        db.close()


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Tel-U Library Explorer - Educational Terminal Scraper CLI"
    )
    parser.add_argument(
        "--mode",
        choices=["mock", "live"],
        default="mock" if settings.scraper_mock_mode else "live",
        help="Run against local mock HTML fixtures or live Open Library Tel-U.",
    )
    parser.add_argument(
        "--max-pages",
        type=int,
        default=5,
        help="Maximum pages to process in this run (capped at 20).",
    )
    parser.add_argument(
        "--delay",
        type=int,
        default=settings.scraper_request_delay_seconds,
        help="Delay in seconds between live HTTP requests.",
    )
    parser.add_argument(
        "--save-db",
        action="store_true",
        help="Persist validated records into PostgreSQL and record a ScrapeRun.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Print extracted records as formatted JSON.",
    )
    args = parser.parse_args()

    if args.mode == "live" and not settings.scraper_enabled:
        print(
            "Live scraping is disabled (SCRAPER_ENABLED=false in .env).\n"
            "Use '--mode mock' to test offline, or set SCRAPER_ENABLED=true in .env after verifying access conditions."
        )
        return 1

    crawler = ResponsibleCrawler(
        delay_seconds=args.delay,
        max_pages=args.max_pages,
        log_fn=print,
    )

    skip_urls = None
    if args.mode == "live" and args.save_db:
        init_db()
        db = SessionLocal()
        try:
            skip_urls = {row[0] for row in db.query(Book.source_url).all()}
        finally:
            db.close()

    try:
        summary = (
            crawler.run_mock()
            if args.mode == "mock"
            else crawler.run_live(skip_urls=skip_urls)
        )
    except KeyboardInterrupt:
        print("\nInterrupted by user (Ctrl+C). Exiting safely.")
        return 130

    new_records = 0
    duplicate_records = 0
    if args.save_db and summary.books:
        new_records, duplicate_records = _persist_cli_books(summary.books)
        db = SessionLocal()
        try:
            db.add(
                ScrapeRun(
                    status=summary.status,
                    mode=summary.mode,
                    pages_processed=summary.pages_processed,
                    records_collected=summary.records_collected,
                    new_records=new_records,
                    duplicate_records=duplicate_records,
                    failed_requests=summary.failed_requests,
                    error_message=summary.error_message,
                    finished_at=datetime.now(timezone.utc),
                )
            )
            db.commit()
        finally:
            db.close()

    print("\n=== Scrape Summary ===")
    print(f"Status           : {summary.status}")
    print(f"Mode             : {summary.mode}")
    print(f"Pages processed  : {summary.pages_processed}")
    print(f"Records collected: {summary.records_collected}")
    print(f"Failed requests  : {summary.failed_requests}")
    if args.save_db:
        print(f"New in DB        : {new_records}")
        print(f"Duplicates in DB : {duplicate_records}")
    if summary.error_message:
        print(f"Note/Error       : {summary.error_message}")

    if args.json:
        print("\n=== Extracted JSON ===")
        print(json.dumps([b.model_dump() for b in summary.books], indent=2, ensure_ascii=False))

    return 0 if summary.status != "failed" else 1


if __name__ == "__main__":
    sys.exit(main())
