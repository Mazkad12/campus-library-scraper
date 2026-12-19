from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.analytics import LibraryAnalyticsResponse
from app.services.analytics_service import compute_library_analytics

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("", response_model=LibraryAnalyticsResponse)
def get_library_analytics(db: Session = Depends(get_db)):
    """Return real-time catalog analytics and collection growth trends."""
    return compute_library_analytics(db)
