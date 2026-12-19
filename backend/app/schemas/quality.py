from pydantic import BaseModel


class QualityIssueBook(BaseModel):
    """A book record flagged with one or more data quality issues."""

    id: int
    title: str
    author: str | None = None
    isbn: str | None = None
    publication_year: int | None = None
    source_url: str
    issues: list[str]
    is_potential_duplicate: bool = False


class DataQualitySummary(BaseModel):
    """Aggregate data quality metrics computed from PostgreSQL."""

    total_books: int
    total_valid: int
    total_incomplete: int
    total_potential_duplicates: int
    quality_percentage: float


class DataQualityResponse(BaseModel):
    """Data quality summary plus paginated flagged records for review."""

    summary: DataQualitySummary
    items: list[QualityIssueBook]
    total_flagged: int
    page: int
    page_size: int
    total_pages: int
