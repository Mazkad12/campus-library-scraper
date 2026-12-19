import re
from datetime import datetime, timezone
from urllib.parse import urlparse
from pydantic import BaseModel


_EMPTY_MARKERS = {"", "-", "--", "n/a", "na", "null", "none", "tidak ada"}


def clean_text(value: str | None) -> str | None:
    """Collapse extra whitespace and normalize empty markers to None."""
    if value is None:
        return None
    collapsed = re.sub(r"\s+", " ", value).strip()
    if collapsed.lower() in _EMPTY_MARKERS:
        return None
    return collapsed


def validate_url(value: str | None) -> str | None:
    """Validate that a URL is an http/https URL with a valid network location."""
    cleaned = clean_text(value)
    if not cleaned:
        return None
    parsed = urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None
    return cleaned


def _is_valid_isbn10(digits: str) -> bool:
    if len(digits) != 10:
        return False
    total = 0
    for idx, ch in enumerate(digits):
        if idx == 9 and ch.upper() == "X":
            val = 10
        elif ch.isdigit():
            val = int(ch)
        else:
            return False
        total += (10 - idx) * val
    return total % 11 == 0


def _is_valid_isbn13(digits: str) -> bool:
    if len(digits) != 13 or not digits.isdigit():
        return False
    if not (digits.startswith("978") or digits.startswith("979")):
        return False
    total = sum((1 if idx % 2 == 0 else 3) * int(ch) for idx, ch in enumerate(digits))
    return total % 10 == 0


def normalize_isbn(value: str | None) -> str | None:
    """Extract and validate ISBN-10 or ISBN-13; return None if invalid."""
    cleaned = clean_text(value)
    if not cleaned:
        return None
    compact = re.sub(r"[^0-9Xx]", "", cleaned).upper()
    if _is_valid_isbn10(compact) or _is_valid_isbn13(compact):
        return compact
    return None


def parse_publication_year(value: str | int | None) -> int | None:
    """Extract a reasonable 4-digit publication year."""
    if value is None:
        return None
    text = str(value)
    match = re.search(r"\b(1[4-9]\d{2}|20\d{2}|2100)\b", text)
    if not match:
        return None
    year = int(match.group(1))
    current_year = datetime.now(timezone.utc).year + 1
    if 1400 <= year <= current_year:
        return year
    return None


class ValidatedBookData(BaseModel):
    """Normalized and validated book metadata ready for persistence."""

    title: str
    author: str | None = None
    isbn: str | None = None
    publisher: str | None = None
    publication_year: int | None = None
    category: str | None = None
    subject: str | None = None
    cover_url: str | None = None
    source_url: str


def validate_book_record(raw: dict) -> ValidatedBookData | None:
    """Validate and normalize a raw scraped book dictionary.

    Returns None if mandatory fields (title or valid source_url) are missing.
    """
    title = clean_text(raw.get("title"))
    source_url = validate_url(raw.get("source_url"))
    if not title or not source_url:
        return None

    return ValidatedBookData(
        title=title[:500],
        author=(clean_text(raw.get("author")) or None),
        isbn=normalize_isbn(raw.get("isbn")),
        publisher=(clean_text(raw.get("publisher")) or None),
        publication_year=parse_publication_year(raw.get("publication_year")),
        category=(clean_text(raw.get("category")) or None),
        subject=(clean_text(raw.get("subject")) or None),
        cover_url=validate_url(raw.get("cover_url")),
        source_url=source_url,
    )
