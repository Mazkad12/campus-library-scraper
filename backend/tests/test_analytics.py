from unittest.mock import patch
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.session import Base, get_db
from app.main import app
from app.models.book import Book
from app.models.scrape_run import ScrapeRun


def test_analytics_endpoint_aggregates_real_database_records():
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
            Book(
                title="Book One",
                author="Author X",
                publisher="Pub A",
                publication_year=2020,
                category="Book",
                source_url="https://openlibrary.telkomuniversity.ac.id/home/catalog/id/10.html",
            ),
            Book(
                title="Book Two",
                author="Author X",
                publisher="Pub B",
                publication_year=2022,
                category="Thesis",
                source_url="https://openlibrary.telkomuniversity.ac.id/home/catalog/id/11.html",
            ),
        ]
    )
    db.add(
        ScrapeRun(
            status="completed",
            mode="live",
            pages_processed=2,
            records_collected=2,
            new_records=2,
        )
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
                res = client.get("/api/analytics")
                assert res.status_code == 200
                body = res.json()
                assert body["total_books"] == 2
                assert body["total_authors"] == 1
                assert body["total_publishers"] == 2
                assert len(body["by_year"]) == 2
                assert body["by_author"][0] == {"label": "Author X", "count": 2}
                assert len(body["collection_trend"]) == 1
                assert body["collection_trend"][0]["cumulative_books"] == 2
    finally:
        app.dependency_overrides.clear()
