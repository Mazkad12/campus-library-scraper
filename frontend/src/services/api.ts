import type {
  Book,
  BookChangesResponse,
  BookFilters,
  BookListResponse,
  DataQualityResponse,
  LibraryAnalytics,
  ScrapeRun,
  ScraperActionResponse,
  ScraperStatus,
} from "../types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    ...init,
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = String(body.detail);
      }
    } catch {
      // keep HTTP status fallback
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export interface BookQueryOptions {
  page?: number;
  pageSize?: number;
  category?: string;
  topic?: string;
  isbn?: string;
  yearFrom?: number;
  yearTo?: number;
  sortBy?: "created_at" | "title" | "publication_year";
  sortOrder?: "asc" | "desc";
}

function buildBookParams(opts: BookQueryOptions, q?: string): URLSearchParams {
  const params = new URLSearchParams({
    page: String(opts.page ?? 1),
    page_size: String(opts.pageSize ?? 12),
    sort_by: opts.sortBy ?? "created_at",
    sort_order: opts.sortOrder ?? "desc",
  });
  if (q !== undefined) params.set("q", q);
  if (opts.category) params.set("category", opts.category);
  if (opts.topic) params.set("topic", opts.topic);
  if (opts.isbn) params.set("isbn", opts.isbn);
  if (opts.yearFrom) params.set("year_from", String(opts.yearFrom));
  if (opts.yearTo) params.set("year_to", String(opts.yearTo));
  return params;
}

export function getBooks(opts: BookQueryOptions = {}): Promise<BookListResponse> {
  return request<BookListResponse>(`/api/books?${buildBookParams(opts).toString()}`);
}

export function searchBooks(q: string, opts: BookQueryOptions = {}): Promise<BookListResponse> {
  return request<BookListResponse>(`/api/books/search?${buildBookParams(opts, q).toString()}`);
}

export function getBookFilters(): Promise<BookFilters> {
  return request<BookFilters>("/api/books/filters");
}

export function getBookById(id: number): Promise<Book> {
  return request<Book>(`/api/books/${id}`);
}

export function getScraperStatus(): Promise<ScraperStatus> {
  return request<ScraperStatus>("/api/scraper/status");
}

export function getScraperHistory(limit = 20): Promise<ScrapeRun[]> {
  return request<ScrapeRun[]>(`/api/scraper/history?limit=${limit}`);
}

export function runScraper(mode: "mock" | "live", maxPages: number): Promise<ScraperActionResponse> {
  return request<ScraperActionResponse>("/api/scraper/run", {
    method: "POST",
    body: JSON.stringify({ mode, max_pages: maxPages }),
  });
}

export function stopScraper(): Promise<ScraperActionResponse> {
  return request<ScraperActionResponse>("/api/scraper/stop", {
    method: "POST",
  });
}

export function getDataQuality(
  issueFilter: "all" | "incomplete" | "duplicates" = "all",
  page = 1,
  pageSize = 20
): Promise<DataQualityResponse> {
  const params = new URLSearchParams({
    issue_filter: issueFilter,
    page: String(page),
    page_size: String(pageSize),
  });
  return request<DataQualityResponse>(`/api/quality?${params.toString()}`);
}

export function getBookChanges(
  changeType: "all" | "new" | "updated" | "missing" = "all",
  page = 1,
  pageSize = 20
): Promise<BookChangesResponse> {
  const params = new URLSearchParams({
    change_type: changeType,
    page: String(page),
    page_size: String(pageSize),
  });
  return request<BookChangesResponse>(`/api/changes?${params.toString()}`);
}

export function verifyChange(changeId: number): Promise<{ id: number; verified: boolean }> {
  return request<{ id: number; verified: boolean }>(`/api/changes/${changeId}/verify`, {
    method: "POST",
  });
}

export function checkBookAvailability(bookId: number): Promise<{
  book_id: number;
  availability_status: string;
  http_status: number;
}> {
  return request(`/api/changes/books/${bookId}/check-availability`, {
    method: "POST",
  });
}

export function getLibraryAnalytics(): Promise<LibraryAnalytics> {
  return request<LibraryAnalytics>("/api/analytics");
}
