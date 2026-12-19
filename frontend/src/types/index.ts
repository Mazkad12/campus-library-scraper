export interface Book {
  id: number;
  title: string;
  author: string | null;
  isbn: string | null;
  publisher: string | null;
  publication_year: number | null;
  category: string | null;
  subject: string | null;
  cover_url: string | null;
  source_url: string;
  availability_status?: string;
  created_at: string;
  updated_at: string;
  last_scraped_at: string | null;
}

export interface BookListResponse {
  items: Book[];
  total: number;
  total_authors: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DistributionBucket {
  label: string;
  count: number;
}

export interface CollectionTrendPoint {
  label: string;
  new_books: number;
  cumulative_books: number;
}

export interface LibraryAnalytics {
  total_books: number;
  total_authors: number;
  total_publishers: number;
  by_year: DistributionBucket[];
  by_author: DistributionBucket[];
  by_category: DistributionBucket[];
  by_publisher: DistributionBucket[];
  collection_trend: CollectionTrendPoint[];
}

export interface BookChangeItem {
  id: number;
  book_id: number;
  book_title: string;
  book_source_url: string;
  availability_status: string;
  scrape_run_id: number | null;
  change_type: "new" | "updated" | "missing";
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  verified: boolean;
  detected_at: string;
}

export interface BookChangeSummary {
  new_count: number;
  updated_count: number;
  missing_count: number;
  unverified_count: number;
}

export interface BookChangesResponse {
  summary: BookChangeSummary;
  items: BookChangeItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DistributionBucket {
  label: string;
  count: number;
}

export interface CollectionTrendPoint {
  label: string;
  new_books: number;
  cumulative_books: number;
}

export interface LibraryAnalytics {
  total_books: number;
  total_authors: number;
  total_publishers: number;
  by_year: DistributionBucket[];
  by_author: DistributionBucket[];
  by_category: DistributionBucket[];
  by_publisher: DistributionBucket[];
  collection_trend: CollectionTrendPoint[];
}

export interface BookFilters {
  categories: string[];
  subjects: string[];
}

export interface ScrapeRun {
  id: number;
  status: string;
  mode: string;
  pages_processed: number;
  records_collected: number;
  new_records: number;
  duplicate_records: number;
  failed_requests: number;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number | null;
}

export interface ScraperStatus {
  is_running: boolean;
  stop_requested: boolean;
  scraper_enabled: boolean;
  scraper_mock_mode: boolean;
  active_run: ScrapeRun | null;
  last_run: ScrapeRun | null;
}

export interface ScraperActionResponse {
  message: string;
  run: ScrapeRun | null;
}

export interface QualityIssueBook {
  id: number;
  title: string;
  author: string | null;
  isbn: string | null;
  publication_year: number | null;
  source_url: string;
  issues: string[];
  is_potential_duplicate: boolean;
}

export interface DataQualitySummary {
  total_books: number;
  total_valid: number;
  total_incomplete: number;
  total_potential_duplicates: number;
  quality_percentage: number;
}

export interface DataQualityResponse {
  summary: DataQualitySummary;
  items: QualityIssueBook[];
  total_flagged: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DistributionBucket {
  label: string;
  count: number;
}

export interface CollectionTrendPoint {
  label: string;
  new_books: number;
  cumulative_books: number;
}

export interface LibraryAnalytics {
  total_books: number;
  total_authors: number;
  total_publishers: number;
  by_year: DistributionBucket[];
  by_author: DistributionBucket[];
  by_category: DistributionBucket[];
  by_publisher: DistributionBucket[];
  collection_trend: CollectionTrendPoint[];
}

export interface BookChangeItem {
  id: number;
  book_id: number;
  book_title: string;
  book_source_url: string;
  availability_status: string;
  scrape_run_id: number | null;
  change_type: "new" | "updated" | "missing";
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  verified: boolean;
  detected_at: string;
}

export interface BookChangeSummary {
  new_count: number;
  updated_count: number;
  missing_count: number;
  unverified_count: number;
}

export interface BookChangesResponse {
  summary: BookChangeSummary;
  items: BookChangeItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DistributionBucket {
  label: string;
  count: number;
}

export interface CollectionTrendPoint {
  label: string;
  new_books: number;
  cumulative_books: number;
}

export interface LibraryAnalytics {
  total_books: number;
  total_authors: number;
  total_publishers: number;
  by_year: DistributionBucket[];
  by_author: DistributionBucket[];
  by_category: DistributionBucket[];
  by_publisher: DistributionBucket[];
  collection_trend: CollectionTrendPoint[];
}
