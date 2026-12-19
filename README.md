# Tel-U Library Explorer

An educational full-stack book catalog discovery platform that collects, validates, and indexes **publicly accessible book metadata** from [Open Library Telkom University](https://openlibrary.telkomuniversity.ac.id) using responsible crawling practices.

## Tech Stack

- **Backend**: Python 3.12+, FastAPI, SQLAlchemy 2.0, Pydantic v2, BeautifulSoup4, HTTPX
- **Database**: PostgreSQL
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Testing & Tooling**: Pytest, Docker Compose, `.env`

## Project Structure

```text
tel-u-library-explorer/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (books, scraper)
│   │   ├── database/       # SQLAlchemy engine, session, init_db
│   │   ├── models/         # ORM models (Book, ScrapeRun)
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── scraper/        # Modular scraper (robots, parser, validator, crawler, cli)
│   │   ├── services/       # Business logic & single-job ScraperManager
│   │   ├── config.py       # Environment configuration
│   │   └── main.py         # FastAPI application entrypoint
│   ├── tests/              # Automated unit & API tests + mock HTML fixtures
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # Navbar, StatsBar, BookCard
│   │   ├── pages/          # CatalogPage, BookDetailPage, ScraperMonitorPage
│   │   ├── services/       # Typed API client
│   │   └── types/          # TypeScript interfaces
│   └── package.json
├── docker-compose.yml
├── .env.example
└── README.md
```

## Setup & Installation

### 1. Environment Configuration
Copy `.env.example` to `.env` at the repository root and update `DATABASE_URL` with your PostgreSQL credentials:

```bash
cp .env.example .env
```

Key environment variables:
- `DATABASE_URL`: PostgreSQL connection string (e.g. `postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/telu_library`)
- `SCRAPER_ENABLED`: Set to `false` by default; set `true` only after verifying access conditions
- `SCRAPER_MOCK_MODE`: `true` by default for safe offline testing
- `SCRAPER_REQUEST_DELAY_SECONDS`: Default `5` seconds between live requests
- `SCRAPER_MAX_PAGES_PER_RUN`: Capped at `20` pages per run

### 2. Database Setup
- **Option A — Local PostgreSQL**: Create a database named `telu_library` in pgAdmin or `psql`. Tables (`books`, `scrape_runs`) are created automatically on backend startup.
- **Option B — Docker Compose**:
  ```bash
  docker compose up -d
  ```

### 3. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --reload
```
API docs will be available at `http://localhost:8000/docs`.

### 4. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

## Terminal Scraper CLI

You can run the scraper directly from the terminal to inspect logs and extracted JSON:

```powershell
cd backend

# Offline mock mode (prints extracted JSON)
.\.venv\Scripts\python.exe -m app.scraper.cli --mode mock --json

# Offline mock mode + save to PostgreSQL
.\.venv\Scripts\python.exe -m app.scraper.cli --mode mock --save-db

# Live mode (requires SCRAPER_ENABLED=true in .env)
.\.venv\Scripts\python.exe -m app.scraper.cli --mode live --max-pages 5 --save-db
```

## REST API Endpoints

- `GET /api/health` — API & database connectivity check
- `GET /api/books` — Paginated book catalog (`page`, `page_size`, `category`)
- `GET /api/books/search?q=` — Case-insensitive search by title or author
- `GET /api/books/{id}` — Single book detail
- `GET /api/scraper/status` — Active/latest scraper job status
- `POST /api/scraper/run` — Trigger a manual job (`mode`, `max_pages`)
- `POST /api/scraper/stop` — Request a safe stop of the active job
- `GET /api/scraper/history` — Previous scraping runs

## Automated Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

## Responsible Crawling & Limitations

- Only collects **publicly accessible catalog metadata** (no PDF downloads, no login-protected pages, no CAPTCHA/anti-bot bypass).
- Checks `robots.txt` before every live run (`robots.txt` is treated as technical guidance, not legal permission).
- Sequential requests only (no concurrency), `5s` default delay, `15s` timeout, max `20` pages per run.
- Stops immediately on HTTP `401`, `403`, or `429`, and uses limited exponential backoff for transient `5xx` errors.
- Automatically skips already-indexed `source_url` entries when discovering new pages from `sitemap.xml`.
