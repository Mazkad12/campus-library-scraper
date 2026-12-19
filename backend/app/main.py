from contextlib import asynccontextmanager
import logging
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.analytics import router as analytics_router
from app.api.books import router as books_router
from app.api.changes import router as changes_router
from app.api.quality import router as quality_router
from app.api.scraper import router as scraper_router
from app.config import settings
from app.database.session import get_db, init_db

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database schema on startup when database is reachable."""
    try:
        init_db()
        logger.info("Database schema verified.")
    except SQLAlchemyError as exc:
        logger.warning("Database initialization skipped (connection unavailable): %s", exc)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Educational book catalog discovery platform for Open Library Telkom University.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(books_router)
app.include_router(scraper_router)
app.include_router(quality_router)
app.include_router(changes_router)
app.include_router(analytics_router)


@app.get("/api/health", tags=["health"])
def health_check(db: Session = Depends(get_db)):
    """Verify API and database connectivity."""
    db_status = "connected"
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        db_status = "disconnected"

    return {
        "status": "ok",
        "app_name": settings.app_name,
        "environment": settings.app_env,
        "database": db_status,
        "scraper_enabled": settings.scraper_enabled,
        "scraper_mock_mode": settings.scraper_mock_mode,
    }
