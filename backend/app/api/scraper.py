from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import SessionLocal, get_db
from app.schemas.scraper import (
    ScrapeRunRead,
    ScraperActionResponse,
    ScraperRunRequest,
    ScraperStatusResponse,
)
from app.services.scraper_service import (
    LiveScraperDisabledError,
    ScraperAlreadyRunningError,
    ScraperNotRunningError,
    scraper_manager,
)

router = APIRouter(prefix="/api/scraper", tags=["scraper"])


@router.get("/status", response_model=ScraperStatusResponse)
def get_scraper_status(db: Session = Depends(get_db)):
    """Return current scraper state and latest run summary."""
    return scraper_manager.get_status(db)


@router.get("/history", response_model=list[ScrapeRunRead])
def get_scraper_history(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Return previous scraping runs ordered newest first."""
    return scraper_manager.get_history(db, limit=limit)


@router.post("/run", response_model=ScraperActionResponse)
def trigger_scraper_run(
    payload: ScraperRunRequest | None = None,
    db: Session = Depends(get_db),
):
    """Trigger a manual scraping job (only one active job allowed at a time)."""
    req = payload or ScraperRunRequest()
    try:
        run = scraper_manager.start_job(
            db=db,
            mode=req.mode,
            max_pages=req.max_pages,
            session_factory=SessionLocal,
        )
    except LiveScraperDisabledError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ScraperAlreadyRunningError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return ScraperActionResponse(
        message=f"Scraping job #{run.id} started in {run.mode} mode.",
        run=run,
    )


@router.post("/stop", response_model=ScraperActionResponse)
def stop_scraper_run(db: Session = Depends(get_db)):
    """Request a safe stop of the active scraping job."""
    try:
        run = scraper_manager.request_stop(db)
    except ScraperNotRunningError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return ScraperActionResponse(
        message="Safe stop requested. Job will halt after current page.",
        run=run,
    )
