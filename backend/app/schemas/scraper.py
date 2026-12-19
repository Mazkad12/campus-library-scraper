from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class ScrapeRunRead(BaseModel):
    """Audit record for a single scraping job."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    mode: str
    pages_processed: int
    records_collected: int
    new_records: int
    duplicate_records: int
    failed_requests: int
    error_message: str | None = None
    started_at: datetime
    finished_at: datetime | None = None
    duration_seconds: float | None = None


class ScraperRunRequest(BaseModel):
    """Optional parameters when triggering a manual scraping job."""

    mode: Literal["mock", "live"] | None = None
    max_pages: int = Field(default=5, ge=1, le=20)


class ScraperStatusResponse(BaseModel):
    """Current scraper state, configuration flags, and latest run."""

    is_running: bool
    stop_requested: bool
    scraper_enabled: bool
    scraper_mock_mode: bool
    active_run: ScrapeRunRead | None = None
    last_run: ScrapeRunRead | None = None


class ScraperActionResponse(BaseModel):
    """Response returned by /api/scraper/run and /api/scraper/stop."""

    message: str
    run: ScrapeRunRead | None = None
