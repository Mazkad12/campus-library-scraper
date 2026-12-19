from dataclasses import dataclass
from urllib.parse import urljoin
from urllib.robotparser import RobotFileParser
import httpx


@dataclass
class RobotsCheckResult:
    """Result of checking robots.txt for a target URL."""

    allowed: bool
    robots_url: str
    status_code: int | None
    note: str


class RobotsChecker:
    """Fetches and evaluates robots.txt rules for a given base URL.

    Note: robots.txt compliance is a technical courtesy and does not
    constitute legal permission to scrape.
    """

    def __init__(self, base_url: str, user_agent: str, timeout_seconds: int = 15) -> None:
        self.base_url = base_url.rstrip("/")
        self.robots_url = urljoin(f"{self.base_url}/", "robots.txt")
        self.user_agent = user_agent
        self.timeout_seconds = timeout_seconds
        self._parser = RobotFileParser()
        self._loaded = False
        self._status_code: int | None = None

    def load(self, client: httpx.Client | None = None) -> RobotsCheckResult:
        """Download and parse robots.txt."""
        own_client = client is None
        if own_client:
            client = httpx.Client(
                headers={"User-Agent": self.user_agent},
                timeout=self.timeout_seconds,
                follow_redirects=True,
            )

        try:
            response = client.get(self.robots_url)
            self._status_code = response.status_code

            if response.status_code in (401, 403, 429):
                self._loaded = False
                return RobotsCheckResult(
                    allowed=False,
                    robots_url=self.robots_url,
                    status_code=response.status_code,
                    note=f"Access restricted while fetching robots.txt (HTTP {response.status_code}).",
                )

            if response.status_code == 404:
                self._parser.parse([])
                self._loaded = True
                return RobotsCheckResult(
                    allowed=True,
                    robots_url=self.robots_url,
                    status_code=404,
                    note="No robots.txt found (404); proceed only if terms permit.",
                )

            response.raise_for_status()
            self._parser.parse(response.text.splitlines())
            self._loaded = True
            return RobotsCheckResult(
                allowed=True,
                robots_url=self.robots_url,
                status_code=response.status_code,
                note="robots.txt loaded successfully (not legal permission).",
            )
        except httpx.HTTPError as exc:
            self._loaded = False
            return RobotsCheckResult(
                allowed=False,
                robots_url=self.robots_url,
                status_code=self._status_code,
                note=f"Failed to fetch robots.txt: {exc}",
            )
        finally:
            if own_client and client is not None:
                client.close()

    def can_fetch(self, target_url: str) -> bool:
        """Check whether the configured User-Agent is allowed to fetch target_url."""
        if not self._loaded:
            return False
        return self._parser.can_fetch(self.user_agent, target_url)
