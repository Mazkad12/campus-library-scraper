from unittest.mock import patch
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.session import Base, get_db
from app.main import app
from app.models.book import Book


def test_data_quality_audit_detects_incomplete_and_potential_duplicates():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    db.add_all(
        [
            # Valid book
            Book(
                title="Clean Architecture",
                author="Robert C. Martin",
                isbn="9780134494166",
                publisher="Prentice Hall",
                publication_year=2017,
                category="Book",
                cover_url="https://openlibrary.telkomuniversity.ac.id/uploads/book/cover/clean.jpg",
                source_url="https://openlibrary.telkomuniversity.ac.id/home/catalog/id/1.html",
            ),
            # Incomplete (missing author, year, cover_url)
            Book(
                title="Incomplete Book",
                author=None,
                publication_year=None,
                cover_url=None,
                source_url="https://openlibrary.telkomuniversity.ac.id/home/catalog/id/2.html",
            ),
            # Potential duplicate pair (same title + author, different source_url)
            Book(
                title="Duplicate Study",
                author="Jane Doe",
                publication_year=2022,
                cover_url="https://openlibrary.telkomuniversity.ac.id/uploads/book/cover/dup1.jpg",
                source_url="https://openlibrary.telkomuniversity.ac.id/home/catalog/id/3.html",
            ),
            Book(
                title="Duplicate Study",
                author="Jane Doe",
                publication_year=2022,
                cover_url="https://openlibrary.telkomuniversity.ac.id/uploads/book/cover/dup2.jpg",
                source_url="https://openlibrary.telkomuniversity.ac.id/home/catalog/id/4.html",
            ),
        ]
    )
    db.commit()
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
                res = client.get("/api/quality?issue_filter=all")
                assert res.status_code == 200
                body = res.json()
                assert body["summary"]["total_books"] == 4
                assert body["summary"]["total_valid"] == 1
                assert body["summary"]["total_incomplete"] == 1
                assert body["summary"]["total_potential_duplicates"] == 2
                assert body["summary"]["quality_percentage"] == 25.0
                assert body["total_flagged"] == 3

                dup_res = client.get("/api/quality?issue_filter=duplicates")
                assert dup_res.status_code == 200
                assert dup_res.json()["total_flagged"] == 2
    finally:
        app.dependency_overrides.clear()
