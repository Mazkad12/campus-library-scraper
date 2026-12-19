import gzip
import httpx

from app.scraper.crawler import ResponsibleCrawler
from app.scraper.parser import parse_book_html, parse_sitemap_index, parse_sitemap_urls
from app.scraper.robots import RobotsChecker
from app.scraper.validator import normalize_isbn, validate_book_record, validate_url


def test_validator_normalizes_whitespace_empty_values_and_isbn():
    raw = {
        "title": "  Clean   Code \n ",
        "author": "  Robert C.   Martin ",
        "isbn": "978-0-13-449416-6",
        "publisher": "-",
        "publication_year": "Published in 2017",
        "category": "N/A",
        "cover_url": "not-a-valid-url",
        "source_url": "https://openlibrary.telkomuniversity.ac.id/home/catalog/id/1.html",
    }
    validated = validate_book_record(raw)
    assert validated is not None
    assert validated.title == "Clean Code"
    assert validated.author == "Robert C. Martin"
    assert validated.isbn == "9780134494166"
    assert validated.publisher is None
    assert validated.publication_year == 2017
    assert validated.category is None
    assert validated.cover_url is None


def test_normalize_isbn_rejects_invalid_checksum_and_accepts_isbn10():
    assert normalize_isbn("0-306-40615-2") == "0306406152"
    assert normalize_isbn("978-0134494166") == "9780134494166"
    assert normalize_isbn("978-0134494169") is None
    assert normalize_isbn("INVALID-ISBN") is None
    assert validate_url("ftp://example.com/book") is None


def test_mock_crawler_parses_all_fixtures():
    crawler = ResponsibleCrawler(max_pages=10)
    summary = crawler.run_mock()

    assert summary.status == "completed"
    assert summary.mode == "mock"
    assert summary.pages_processed == 3
    assert summary.records_collected == 3
    assert summary.failed_requests == 0

    titles = {b.title for b in summary.books}
    assert "Clean Architecture: A Craftsman's Guide to Software Structure and Design" in titles
    assert "Perancangan Sistem Informasi Perpustakaan Berbasis Web" in titles
    assert "Designing Data-Intensive Applications" in titles

    messy = next(b for b in summary.books if b.title == "Designing Data-Intensive Applications")
    assert messy.isbn is None
    assert messy.publisher is None
    assert messy.publication_year is None
    assert messy.cover_url == "https://openlibrary.telkomuniversity.ac.id/uploads/book/cover/ddia.jpg"


def test_sitemap_parsers_handle_index_and_gzipped_urls():
    index_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <sitemap><loc>https://openlibrary.telkomuniversity.ac.id/sitemaps/catalog-000001.xml.gz</loc></sitemap>
    </sitemapindex>"""
    child_sitemaps = parse_sitemap_index(index_xml)
    assert child_sitemaps == ["https://openlibrary.telkomuniversity.ac.id/sitemaps/catalog-000001.xml.gz"]

    urlset_xml = b"""<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>https://openlibrary.telkomuniversity.ac.id/home/catalog/id/14/slug/test.html</loc></url>
    </urlset>"""
    urls = parse_sitemap_urls(gzip.compress(urlset_xml), is_gzip=True)
    assert urls == ["https://openlibrary.telkomuniversity.ac.id/home/catalog/id/14/slug/test.html"]


def test_robots_checker_respects_disallow_rules():
    robots_txt = "User-agent: *\nDisallow: /admin/\nAllow: /home/\n"
    transport = httpx.MockTransport(
        lambda request: httpx.Response(200, text=robots_txt)
    )
    with httpx.Client(transport=transport) as client:
        checker = RobotsChecker("https://openlibrary.telkomuniversity.ac.id", "TelULibraryExplorerBot/1.0")
        result = checker.load(client=client)
        assert result.allowed is True
        assert checker.can_fetch("https://openlibrary.telkomuniversity.ac.id/home/catalog/id/1.html") is True
        assert checker.can_fetch("https://openlibrary.telkomuniversity.ac.id/admin/panel") is False


def test_live_crawler_stops_immediately_on_429_and_retries_503():
    sample_html = """<html><head>
      <meta name="DC.Title" content="Test Book" />
      <meta name="DC.Creator.PersonalName" content="Test Author" />
    </head><body></body></html>"""

    calls: list[str] = []
    sleeps: list[float] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nAllow: /\n")
        if request.url.path == "/page-1":
            # First hit 503 with Retry-After: 1, second hit 200
            if calls.count(str(request.url)) == 1:
                return httpx.Response(503, headers={"Retry-After": "1"})
            return httpx.Response(200, text=sample_html)
        if request.url.path == "/page-2":
            return httpx.Response(429)
        return httpx.Response(200, text=sample_html)

    transport = httpx.MockTransport(handler)
    with httpx.Client(transport=transport) as client:
        crawler = ResponsibleCrawler(
            delay_seconds=5,
            max_pages=5,
            sleep_fn=sleeps.append,
        )
        summary = crawler.run_live(
            target_urls=[
                "https://openlibrary.telkomuniversity.ac.id/page-1",
                "https://openlibrary.telkomuniversity.ac.id/page-2",
                "https://openlibrary.telkomuniversity.ac.id/page-3",
            ],
            client=client,
        )

    assert summary.status == "stopped"
    assert summary.records_collected == 1
    assert summary.failed_requests == 1
    assert "429" in (summary.error_message or "")
    # Backoff sleep (1s from Retry-After) + inter-page delay (5s before page-2), never reached page-3
    assert sleeps == [1, 5]
    assert "https://openlibrary.telkomuniversity.ac.id/page-3" not in calls


def test_discover_urls_skips_already_indexed_urls():
    index_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <sitemap><loc>https://openlibrary.telkomuniversity.ac.id/sitemaps/catalog-000001.xml.gz</loc></sitemap>
    </sitemapindex>"""
    urlset_xml = b"""<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>https://openlibrary.telkomuniversity.ac.id/home/catalog/id/1.html</loc></url>
      <url><loc>https://openlibrary.telkomuniversity.ac.id/home/catalog/id/2.html</loc></url>
      <url><loc>https://openlibrary.telkomuniversity.ac.id/home/catalog/id/3.html</loc></url>
    </urlset>"""

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/sitemap.xml":
            return httpx.Response(200, text=index_xml)
        if request.url.path == "/sitemaps/catalog-000001.xml.gz":
            return httpx.Response(200, content=gzip.compress(urlset_xml))
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    with httpx.Client(transport=transport) as client:
        crawler = ResponsibleCrawler(max_pages=2)
        discovered = crawler._discover_urls_from_sitemap(
            client,
            skip_urls={"https://openlibrary.telkomuniversity.ac.id/home/catalog/id/1.html"},
        )

    assert discovered == [
        "https://openlibrary.telkomuniversity.ac.id/home/catalog/id/2.html",
        "https://openlibrary.telkomuniversity.ac.id/home/catalog/id/3.html",
    ]
