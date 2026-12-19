import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, GitCompare, ShieldCheck } from "lucide-react";
import { BookCard } from "../components/BookCard";
import { StatsBar } from "../components/StatsBar";
import type { NavTab } from "../components/Navbar";
import { getBookChanges, getBooks, getDataQuality } from "../services/api";
import type { Book, BookChangeSummary, DataQualitySummary, ScraperStatus } from "../types";

interface OverviewPageProps {
  scraperStatus: ScraperStatus | null;
  onSelectBook: (id: number) => void;
  onNavigate: (tab: NavTab) => void;
}

export function OverviewPage({
  scraperStatus,
  onSelectBook,
  onNavigate,
}: OverviewPageProps) {
  const [totalBooks, setTotalBooks] = useState(0);
  const [totalAuthors, setTotalAuthors] = useState(0);
  const [latestBooks, setLatestBooks] = useState<Book[]>([]);
  const [quality, setQuality] = useState<DataQualitySummary | null>(null);
  const [changes, setChanges] = useState<BookChangeSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [booksRes, qualityRes, changesRes] = await Promise.all([
          getBooks({ page: 1, pageSize: 6 }),
          getDataQuality("all", 1, 1),
          getBookChanges("all", 1, 1),
        ]);
        if (cancelled) return;
        setTotalBooks(booksRes.total);
        setTotalAuthors(booksRes.total_authors);
        setLatestBooks(booksRes.items);
        setQuality(qualityRes.summary);
        setChanges(changesRes.summary);
      } catch {
        // non-blocking
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [scraperStatus?.is_running, scraperStatus?.last_run?.id]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">OPLIB Data Intelligence</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Overview of Open Library Telkom University catalog indexing, data quality, and change tracking.
        </p>
      </div>

      <StatsBar
        totalBooks={totalBooks}
        totalAuthors={totalAuthors}
        scraperStatus={scraperStatus}
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <button
          onClick={() => onNavigate("quality")}
          className="flex items-center justify-between rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-left hover:border-zinc-400 dark:hover:border-zinc-600"
        >
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <ShieldCheck className="h-3.5 w-3.5" />
              Data Quality Score
            </span>
            <p className="mt-1.5 font-mono text-xl font-semibold">
              {quality ? `${quality.quality_percentage}%` : "—"}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-zinc-400" />
        </button>

        <button
          onClick={() => onNavigate("changes")}
          className="flex items-center justify-between rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-left hover:border-zinc-400 dark:hover:border-zinc-600"
        >
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <GitCompare className="h-3.5 w-3.5" />
              Tracked Changes
            </span>
            <p className="mt-1.5 font-mono text-xl font-semibold">
              {changes
                ? `${changes.new_count} new · ${changes.updated_count} updated`
                : "—"}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-zinc-400" />
        </button>

        <button
          onClick={() => onNavigate("analytics")}
          className="flex items-center justify-between rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-left hover:border-zinc-400 dark:hover:border-zinc-600"
        >
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <BarChart3 className="h-3.5 w-3.5" />
              Library Analytics
            </span>
            <p className="mt-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              View distributions & trends
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-zinc-400" />
        </button>
      </section>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Latest Indexed Books</h2>
          <button
            onClick={() => onNavigate("catalog")}
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            Browse full catalog
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 animate-pulse rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latestBooks.map((book) => (
              <BookCard key={book.id} book={book} onSelect={onSelectBook} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
