from collections.abc import Callable
from datetime import datetime, timezone
import logging
import threading
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.database.session import SessionLocal
from app.models.book import Book
from app.models.scrape_run import ScrapeRun
from app.scraper.crawler import ResponsibleCrawler
from app.services.book_service import save_books_to_db

logger = logging.getLogger(__name__)


class ScraperAlreadyRunningError(Exception):
    """Raised when a scraping job is already active."""


class LiveScraperDisabledError(Exception):
    """Raised when live scraping is requested while SCRAPER_ENABLED is false."""


class ScraperNotRunningError(Exception):
    """Raised when stop is requested while no scraping job is active."""


class ScraperManager:
    """Thread-safe coordinator ensuring only one scraping job runs at a time."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._stop_event = threading.Event()
        self._active_run_id: int | None = None
        self._worker_thread: threading.Thread | None = None

    @property
    def is_running(self) -> bool:
        with self._lock:
            return self._active_run_id is not None

    @property
    def stop_requested(self) -> bool:
        return self._stop_event.is_set()

    def get_status(self, db: Session) -> dict:
        """Return current scraper state along with active and latest runs."""
        with self._lock:
            active_id = self._active_run_id
            stop_flag = self._stop_event.is_set()

        active_run = (
            db.query(ScrapeRun).filter(ScrapeRun.id == active_id).first()
            if active_id is not None
            else None
        )
        last_run = (
            db.query(ScrapeRun)
            .order_by(ScrapeRun.started_at.desc(), ScrapeRun.id.desc())
            .first()
        )
        return {
            "is_running": active_id is not None,
            "stop_requested": stop_flag,
            "scraper_enabled": settings.scraper_enabled,
            "scraper_mock_mode": settings.scraper_mock_mode,
            "active_run": active_run,
            "last_run": last_run,
        }

    def get_history(self, db: Session, limit: int = 20) -> list[ScrapeRun]:
        """Return recent scraping runs ordered newest first."""
        return (
            db.query(ScrapeRun)
            .order_by(ScrapeRun.started_at.desc(), ScrapeRun.id.desc())
            .limit(limit)
            .all()
        )

    def start_job(
        self,
        db: Session,
        mode: str | None = None,
        max_pages: int = 5,
        session_factory: Callable[[], Session] = SessionLocal,
    ) -> ScrapeRun:
        """Validate configuration and launch a single background scraping job."""
        resolved_mode = mode or ("mock" if settings.scraper_mock_mode else "live")
        if resolved_mode == "live" and not settings.scraper_enabled:
            raise LiveScraperDisabledError(
                "Live scraping is disabled (SCRAPER_ENABLED=false). Use mock mode or enable it in .env."
            )

        with self._lock:
            if self._active_run_id is not None:
                raise ScraperAlreadyRunningError("A scraping job is already running.")

            self._stop_event.clear()
            run = ScrapeRun(
                status="running",
                mode=resolved_mode,
            )
            db.add(run)
            db.commit()
            db.refresh(run)
            self._active_run_id = run.id

            thread = threading.Thread(
                target=self._run_worker,
                args=(run.id, resolved_mode, max_pages, session_factory),
                daemon=True,
                name=f"scraper-job-{run.id}",
            )
            self._worker_thread = thread
            thread.start()
            return run

    def request_stop(self, db: Session) -> ScrapeRun | None:
        """Signal the active scraping job to stop safely after the current page."""
        with self._lock:
            if self._active_run_id is None:
                raise ScraperNotRunningError("No active scraping job to stop.")
            self._stop_event.set()
            active_id = self._active_run_id

        return db.query(ScrapeRun).filter(ScrapeRun.id == active_id).first()

    def _run_worker(
        self,
        run_id: int,
        mode: str,
        max_pages: int,
        session_factory: sessionmaker | Callable[[], Session],
    ) -> None:
        db = session_factory()
        try:
            crawler = ResponsibleCrawler(
                max_pages=max_pages,
                log_fn=lambda msg: logger.info("[Job %s] %s", run_id, msg),
            )
            existing_urls = (
                {row[0] for row in db.query(Book.source_url).all()}
                if mode == "live"
                else None
            )
            summary = (
                crawler.run_mock(stop_requested=self._stop_event.is_set)
                if mode == "mock"
                else crawler.run_live(
                    stop_requested=self._stop_event.is_set,
                    skip_urls=existing_urls,
                )
            )

            new_records = 0
            duplicate_records = 0
            if summary.books:
                new_records, duplicate_records = save_books_to_db(
                    db,
                    summary.books,
                    scrape_run_id=run_id,
                )

            run = db.query(ScrapeRun).filter(ScrapeRun.id == run_id).first()
            if run:
                run.status = summary.status
                run.pages_processed = summary.pages_processed
                run.records_collected = summary.records_collected
                run.new_records = new_records
                run.duplicate_records = duplicate_records
                run.failed_requests = summary.failed_requests
                run.error_message = summary.error_message
                run.finished_at = datetime.now(timezone.utc)
                db.commit()
        except Exception as exc:
            logger.exception("Scraping job %s failed unexpectedly", run_id)
            run = db.query(ScrapeRun).filter(ScrapeRun.id == run_id).first()
            if run:
                run.status = "failed"
                run.error_message = str(exc)
                run.finished_at = datetime.now(timezone.utc)
                db.commit()
        finally:
            db.close()
            with self._lock:
                self._active_run_id = None
                self._worker_thread = None
                self._stop_event.clear()


scraper_manager = ScraperManager()
