from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
import time
import httpx

from app.config import settings
from app.scraper.parser import parse_book_html, parse_sitemap_index, parse_sitemap_urls
from app.scraper.robots import RobotsChecker
from app.scraper.validator import ValidatedBookData, validate_book_record

FIXTURES_DIR = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "mock_catalog_pages"
STOP_STATUS_CODES = {401, 403, 429}
TRANSIENT_STATUS_CODES = {500, 502, 503, 504}


@dataclass
class CrawlSummary:
    """Result summary returned by a crawler run."""

    status: str  # completed | stopped | failed
    mode: str  # mock | live
    pages_processed: int = 0
    records_collected: int = 0
    failed_requests: int = 0
    error_message: str | None = None
    books: list[ValidatedBookData] = field(default_factory=list)


class ResponsibleCrawler:
    """Sequential, rate-limited scraper with robots.txt checks and mock mode."""

    def __init__(
        self,
        base_url: str | None = None,
        user_agent: str | None = None,
        delay_seconds: int | None = None,
        timeout_seconds: int | None = None,
        max_pages: int | None = None,
        sleep_fn: Callable[[float], None] = time.sleep,
        log_fn: Callable[[str], None] | None = None,
    ) -> None:
        self.base_url = (base_url or settings.scraper_base_url).rstrip("/")
        self.user_agent = user_agent or settings.scraper_user_agent
        self.delay_seconds = (
            settings.scraper_request_delay_seconds if delay_seconds is None else delay_seconds
        )
        self.timeout_seconds = (
            settings.scraper_request_timeout_seconds if timeout_seconds is None else timeout_seconds
        )
        configured_max = settings.scraper_max_pages_per_run if max_pages is None else max_pages
        self.max_pages = min(max(1, configured_max), 20)
        self.sleep_fn = sleep_fn
        self.log_fn = log_fn or (lambda _msg: None)

    def _log(self, message: str) -> None:
        self.log_fn(message)

    def run_mock(
        self,
        fixtures_dir: Path | None = None,
        stop_requested: Callable[[], bool] | None = None,
    ) -> CrawlSummary:
        """Run the parser and validator against local mock HTML fixtures."""
        target_dir = fixtures_dir or FIXTURES_DIR
        summary = CrawlSummary(status="completed", mode="mock")

        if not target_dir.exists():
            summary.status = "failed"
            summary.error_message = f"Mock fixtures directory not found: {target_dir}"
            return summary

        html_files = sorted(target_dir.glob("*.html"))[: self.max_pages]
        self._log(f"[MOCK] Found {len(html_files)} HTML fixture(s) in {target_dir}")

        for idx, html_file in enumerate(html_files, start=1):
            if stop_requested and stop_requested():
                summary.status = "stopped"
                self._log("[MOCK] Stop requested. Halting safely.")
                break

            source_url = f"{self.base_url}/mock/catalog/{html_file.stem}.html"
            self._log(f"[MOCK] ({idx}/{len(html_files)}) Parsing {html_file.name} ...")
            html = html_file.read_text(encoding="utf-8")
            raw = parse_book_html(html, source_url=source_url, base_url=self.base_url)
            validated = validate_book_record(raw)
            summary.pages_processed += 1

            if validated:
                summary.books.append(validated)
                summary.records_collected += 1
                self._log(f"  -> OK: {validated.title}")
            else:
                summary.failed_requests += 1
                self._log(f"  -> SKIPPED: invalid or missing required fields")

        return summary

    def _fetch_with_backoff(
        self,
        client: httpx.Client,
        url: str,
        max_retries: int = 2,
    ) -> tuple[httpx.Response | None, str | None]:
        """Fetch a single URL with limited exponential backoff for 5xx errors.

        Returns (response, stop_reason). stop_reason is set on 401/403/429.
        """
        for attempt in range(max_retries + 1):
            try:
                response = client.get(url)
            except httpx.HTTPError as exc:
                if attempt < max_retries:
                    wait = 2**attempt
                    self._log(f"  -> Network error ({exc}); retrying in {wait}s...")
                    self.sleep_fn(wait)
                    continue
                return None, None

            if response.status_code in STOP_STATUS_CODES:
                return response, f"Stopped immediately on HTTP {response.status_code}"

            if response.status_code in TRANSIENT_STATUS_CODES and attempt < max_retries:
                retry_after = response.headers.get("Retry-After")
                wait = int(retry_after) if (retry_after and retry_after.isdigit()) else (2**attempt)
                self._log(f"  -> HTTP {response.status_code}; backing off {wait}s...")
                self.sleep_fn(wait)
                continue

            return response, None

        return None, None

    def run_live(
        self,
        target_urls: list[str] | None = None,
        client: httpx.Client | None = None,
        stop_requested: Callable[[], bool] | None = None,
        skip_urls: set[str] | None = None,
    ) -> CrawlSummary:
        """Sequentially crawl permitted catalog URLs with responsible rate limiting."""
        summary = CrawlSummary(status="completed", mode="live")
        own_client = client is None
        if own_client:
            client = httpx.Client(
                headers={"User-Agent": self.user_agent},
                timeout=self.timeout_seconds,
                follow_redirects=True,
            )

        try:
            robots = RobotsChecker(
                base_url=self.base_url,
                user_agent=self.user_agent,
                timeout_seconds=self.timeout_seconds,
            )
            self._log(f"[LIVE] Checking {robots.robots_url} ...")
            robots_result = robots.load(client=client)
            self._log(f"  -> {robots_result.note}")
            if not robots_result.allowed:
                summary.status = "stopped"
                summary.error_message = robots_result.note
                return summary

            urls = target_urls
            if urls is None:
                urls = self._discover_urls_from_sitemap(client, skip_urls=skip_urls)
                if not urls:
                    summary.status = "failed"
                    summary.error_message = "No catalog URLs discovered from sitemap."
                    return summary

            urls = urls[: self.max_pages]
            self._log(f"[LIVE] Queued {len(urls)} page(s) (delay={self.delay_seconds}s, max={self.max_pages})")

            for idx, url in enumerate(urls, start=1):
                if stop_requested and stop_requested():
                    summary.status = "stopped"
                    self._log("[LIVE] Stop requested. Halting safely.")
                    break

                if not robots.can_fetch(url):
                    self._log(f"[LIVE] ({idx}/{len(urls)}) Disallowed by robots.txt: {url}")
                    continue

                if idx > 1 and self.delay_seconds > 0:
                    self._log(f"  -> Waiting {self.delay_seconds}s before next request...")
                    self.sleep_fn(self.delay_seconds)

                self._log(f"[LIVE] ({idx}/{len(urls)}) Fetching {url}")
                response, stop_reason = self._fetch_with_backoff(client, url)
                if stop_reason:
                    summary.status = "stopped"
                    summary.error_message = stop_reason
                    summary.failed_requests += 1
                    self._log(f"  -> {stop_reason}")
                    break

                if response is None or response.status_code >= 400:
                    summary.failed_requests += 1
                    status = response.status_code if response else "network-error"
                    self._log(f"  -> Failed ({status})")
                    continue

                raw = parse_book_html(response.text, source_url=url, base_url=self.base_url)
                validated = validate_book_record(raw)
                summary.pages_processed += 1
                if validated:
                    summary.books.append(validated)
                    summary.records_collected += 1
                    self._log(f"  -> Parsed: {validated.title}")
                else:
                    summary.failed_requests += 1
                    self._log("  -> Skipped: invalid metadata")

            return summary
        finally:
            if own_client and client is not None:
                client.close()

    def _discover_urls_from_sitemap(
        self,
        client: httpx.Client,
        skip_urls: set[str] | None = None,
    ) -> list[str]:
        """Fetch sitemap.xml and extract up to max_pages unindexed catalog URLs."""
        sitemap_url = f"{self.base_url}/sitemap.xml"
        self._log(f"[LIVE] Fetching sitemap index: {sitemap_url}")
        resp, stop_reason = self._fetch_with_backoff(client, sitemap_url)
        if stop_reason or resp is None or resp.status_code >= 400:
            return []

        skipped = skip_urls or set()
        child_sitemaps = parse_sitemap_index(resp.text)
        if not child_sitemaps:
            candidates = parse_sitemap_urls(resp.content, is_gzip=False)
            fresh = [u for u in candidates if u not in skipped]
            return (fresh or candidates)[: self.max_pages]

        collected: list[str] = []
        for child_url in child_sitemaps:
            self._log(f"[LIVE] Fetching child sitemap: {child_url}")
            child_resp, child_stop = self._fetch_with_backoff(client, child_url)
            if child_stop or child_resp is None or child_resp.status_code >= 400:
                continue

            candidates = parse_sitemap_urls(
                child_resp.content,
                is_gzip=child_url.endswith(".gz"),
            )
            fresh = [u for u in candidates if u not in skipped]
            collected.extend(fresh)
            if len(collected) >= self.max_pages:
                break

        return collected[: self.max_pages]
