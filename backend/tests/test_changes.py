from unittest.mock import patch
from fastapi.testclient import TestClient
import httpx
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.session import Base, get_db
from app.main import app
from app.models.book import Book
from app.scraper.validator import ValidatedBookData
from app.services.book_service import save_books_to_db
from app.services.change_service import verify_book_availability


def test_change_detection_tracks_new_updated_and_missing_books():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    source_url = "https://openlibrary.telkomuniversity.ac.id/home/catalog/id/500.html"

    # Initial insert -> records 'new'
    save_books_to_db(
        db,
        [
            ValidatedBookData(
                title="Original Title",
                author="Author A",
                publication_year=2020,
                source_url=source_url,
            )
        ],
    )

    # Re-scrape with updated title and year -> records 'updated'
    save_books_to_db(
        db,
        [
            ValidatedBookData(
                title="Updated Title",
                author="Author A",
                publication_year=2021,
                source_url=source_url,
            )
        ],
    )

    book = db.query(Book).filter(Book.source_url == source_url).first()
    assert book is not None

    # Simulate 404 when verifying URL -> marks 'possibly_unavailable' and records 'missing'
    transport = httpx.MockTransport(lambda _req: httpx.Response(404))
    with httpx.Client(transport=transport) as client:
        updated_book, status_code = verify_book_availability(db, book.id, client=client)

    assert status_code == 404
    assert updated_book is not None
    assert updated_book.availability_status == "possibly_unavailable"
    db.close()

    def override_get_db():
        s = TestingSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with patch("app.main.init_db"):
            with TestClient(app) as client:
                res = client.get("/api/changes?change_type=all")
                assert res.status_code == 200
                body = res.json()
                assert body["summary"]["new_count"] == 1
                assert body["summary"]["updated_count"] == 2
                assert body["summary"]["missing_count"] == 1

                first_change_id = body["items"][0]["id"]
                verify_res = client.post(f"/api/changes/{first_change_id}/verify")
                assert verify_res.status_code == 200
                assert verify_res.json()["verified"] is True
    finally:
        app.dependency_overrides.clear()
