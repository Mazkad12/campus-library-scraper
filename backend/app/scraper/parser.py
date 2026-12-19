import gzip
import re
import xml.etree.ElementTree as ET
from urllib.parse import urljoin
from bs4 import BeautifulSoup


SITEMAP_NS = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}


def _get_meta(soup: BeautifulSoup, *names: str) -> str | None:
    """Return the first non-empty content attribute matching any meta name/property."""
    for name in names:
        tag = soup.find("meta", attrs={"name": name}) or soup.find("meta", attrs={"property": name})
        if tag and tag.get("content"):
            content = str(tag["content"]).strip()
            if content:
                return content
    return None


def parse_book_html(html: str, source_url: str, base_url: str = "https://openlibrary.telkomuniversity.ac.id") -> dict:
    """Extract raw book metadata from an Open Library Tel-U catalog HTML page."""
    soup = BeautifulSoup(html, "html.parser")

    title = _get_meta(soup, "DC.Title", "citation_title", "og:title", "title")
    if not title:
        h1 = soup.find("h1")
        if h1:
            title = h1.get_text(" ", strip=True)

    author = _get_meta(soup, "DC.Creator.PersonalName", "citation_author", "author")
    publisher = _get_meta(soup, "DC.Publisher", "citation_publisher", "citation_dissertation_institution")
    publication_year = _get_meta(soup, "DC.Date", "citation_publication_date")
    category = _get_meta(soup, "DC.Type")
    subject = _get_meta(soup, "DC.Subject", "keywords")

    isbn = _get_meta(soup, "citation_isbn", "DC.Identifier.ISBN")
    if not isbn:
        # Fallback: look for explicit "ISBN" label in page text
        isbn_match = re.search(r"ISBN(?:-1[03])?\s*[:\-]?\s*([0-9Xx\-]{10,17})", soup.get_text(" "))
        if isbn_match:
            isbn = isbn_match.group(1)

    cover_url = _get_meta(soup, "og:image")
    if not cover_url:
        cover_img = soup.find("img", alt=re.compile(r"sampul|cover", re.IGNORECASE))
        if cover_img and cover_img.get("src"):
            cover_url = urljoin(f"{base_url.rstrip('/')}/", str(cover_img["src"]))

    return {
        "title": title,
        "author": author,
        "isbn": isbn,
        "publisher": publisher,
        "publication_year": publication_year,
        "category": category,
        "subject": subject,
        "cover_url": cover_url,
        "source_url": source_url,
    }


def parse_sitemap_index(xml_text: str) -> list[str]:
    """Extract child sitemap URLs from a sitemapindex XML document."""
    root = ET.fromstring(xml_text)
    return [
        el.text.strip()
        for el in root.findall(".//sm:sitemap/sm:loc", SITEMAP_NS)
        if el.text and el.text.strip()
    ]


def parse_sitemap_urls(content: bytes, is_gzip: bool = False) -> list[str]:
    """Extract catalog page URLs from a sitemap XML (optionally gzip-compressed)."""
    raw_bytes = gzip.decompress(content) if is_gzip else content
    root = ET.fromstring(raw_bytes)
    return [
        el.text.strip()
        for el in root.findall(".//sm:url/sm:loc", SITEMAP_NS)
        if el.text and el.text.strip()
    ]
