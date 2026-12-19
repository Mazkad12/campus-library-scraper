import time
from unittest.mock import patch
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.session import Base, get_db
from app.main import app
from app.models.book import Book
from app.scraper.validator import ValidatedBookData
from app.services.book_service import save_books_to_db


def _create_test_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestingSessionLocal, engine


def test_books_list_search_and_detail_endpoints():
    TestingSessionLocal, _ = _create_test_client()
    db = TestingSessionLocal()
    save_books_to_db(
        db,
        [
            ValidatedBookData(
                title="Clean Code",
                author="Robert C. Martin",
                isbn="9780132350884",
                publisher="Prentice Hall",
                publication_year=2008,
                category="Book",
                subject="Software Engineering, Informatika",
                source_url="https://openlibrary.telkomuniversity.ac.id/home/catalog/id/101.html",
            ),
            ValidatedBookData(
                title="Designing Data-Intensive Applications",
                author="Martin Kleppmann",
                publisher="O'Reilly",
                publication_year=2017,
                category="Thesis",
                subject="Distributed Systems",
                source_url="https://openlibrary.telkomuniversity.ac.id/home/catalog/id/102.html",
            ),
        ],
    )
    first_book = db.query(Book).filter(Book.title == "Clean Code").first()
    db.close()

    try:
        with patch("app.main.init_db"):
            with TestClient(app) as client:
                res = client.get("/api/books?page=1&page_size=1")
                assert res.status_code == 200
                data = res.json()
                assert data["total"] == 2
                assert data["total_authors"] == 2
                assert data["total_pages"] == 2
                assert len(data["items"]) == 1

                search_res = client.get("/api/books/search?q=Kleppmann")
                assert search_res.status_code == 200
                assert search_res.json()["total"] == 1
                assert search_res.json()["items"][0]["title"] == "Designing Data-Intensive Applications"

                detail_res = client.get(f"/api/books/{first_book.id}")
                assert detail_res.status_code == 200
                assert detail_res.json()["isbn"] == "9780132350884"

                missing_res = client.get("/api/books/99999")
                assert missing_res.status_code == 404

                filters_res = client.get("/api/books/filters")
                assert filters_res.status_code == 200
                assert "Book" in filters_res.json()["categories"]
                assert "Thesis" in filters_res.json()["categories"]
                assert "Informatika" in filters_res.json()["subjects"]

                topic_res = client.get("/api/books?category=Book&topic=Informatika")
                assert topic_res.status_code == 200
                assert topic_res.json()["total"] == 1
                assert topic_res.json()["items"][0]["title"] == "Clean Code"
    finally:
        app.dependency_overrides.clear()


def test_scraper_endpoints_status_run_history_and_stop():
    TestingSessionLocal, _ = _create_test_client()

    try:
        with (
            patch("app.main.init_db"),
            patch("app.api.scraper.SessionLocal", TestingSessionLocal),
        ):
            with TestClient(app) as client:
                # Idle status
                status_res = client.get("/api/scraper/status")
                assert status_res.status_code == 200
                assert status_res.json()["is_running"] is False

                # Stop while idle -> 409
                stop_res = client.post("/api/scraper/stop")
                assert stop_res.status_code == 409

                # Live mode while disabled -> 400
                with patch("app.services.scraper_service.settings.scraper_enabled", False):
                    live_res = client.post("/api/scraper/run", json={"mode": "live", "max_pages": 2})
                    assert live_res.status_code == 400

                # Mock mode run -> 200
                run_res = client.post("/api/scraper/run", json={"mode": "mock", "max_pages": 5})
                assert run_res.status_code == 200
                assert "started in mock mode" in run_res.json()["message"]

                # Wait briefly for background thread to finish mock fixtures
                for _ in range(20):
                    s = client.get("/api/scraper/status").json()
                    if not s["is_running"]:
                        break
                    time.sleep(0.1)

                history_res = client.get("/api/scraper/history")
                assert history_res.status_code == 200
                history = history_res.json()
                assert len(history) == 1
                assert history[0]["status"] == "completed"
                assert history[0]["new_records"] == 3
    finally:
        app.dependency_overrides.clear()
