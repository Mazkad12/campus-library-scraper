from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve project root (.env lives at tel-u-library-explorer/.env)
PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "Tel-U Library Explorer"
    app_env: str = "development"
    debug: bool = True
    api_host: str = "0.0.0.0"
    api_port: int = 8000

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/telu_library"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Responsible crawling defaults
    scraper_enabled: bool = False
    scraper_mock_mode: bool = True
    scraper_base_url: str = "https://openlibrary.telkomuniversity.ac.id"
    scraper_user_agent: str = "TelULibraryExplorerBot/1.0 (+educational-project; respectful-crawler)"
    scraper_request_delay_seconds: int = 5
    scraper_request_timeout_seconds: int = 15
    scraper_max_pages_per_run: int = 20

    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
