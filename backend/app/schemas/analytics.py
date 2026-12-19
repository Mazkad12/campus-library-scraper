from pydantic import BaseModel


class DistributionBucket(BaseModel):
    """Label-count pair for categorical or yearly distributions."""

    label: str
    count: int


class CollectionTrendPoint(BaseModel):
    """Collection growth point over scraping runs or dates."""

    label: str
    new_books: int
    cumulative_books: int


class LibraryAnalyticsResponse(BaseModel):
    """Complete catalog analytics computed from live database records."""

    total_books: int
    total_authors: int
    total_publishers: int
    by_year: list[DistributionBucket]
    by_author: list[DistributionBucket]
    by_category: list[DistributionBucket]
    by_publisher: list[DistributionBucket]
    collection_trend: list[CollectionTrendPoint]
