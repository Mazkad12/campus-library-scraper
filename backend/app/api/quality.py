from typing import Literal
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.quality import DataQualityResponse
from app.services.quality_service import evaluate_data_quality

router = APIRouter(prefix="/api/quality", tags=["quality"])


@router.get("", response_model=DataQualityResponse)
def get_data_quality(
    issue_filter: Literal["all", "incomplete", "duplicates"] = Query(default="all"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Audit book metadata quality and return flagged records for review."""
    return evaluate_data_quality(
        db=db,
        issue_filter=issue_filter,
        page=page,
        page_size=page_size,
    )
