import { FormEvent, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Filter, Search, X } from "lucide-react";
import { BookCard } from "../components/BookCard";
import { StatsBar } from "../components/StatsBar";
import { getBookFilters, getBooks, searchBooks } from "../services/api";
import type { Book, ScraperStatus } from "../types";

interface CatalogPageProps {
  scraperStatus: ScraperStatus | null;
  onSelectBook: (id: number) => void;
}

const TOPIC_PRESETS = [
  "Informatika",
  "DKV",
  "Psikologi",
  "Telekomunikasi",
  "Manajemen",
  "Software",
];

export function CatalogPage({ scraperStatus, onSelectBook }: CatalogPageProps) {
  const [books, setBooks] = useState<Book[]>([]);
  const [total, setTotal] = useState(0);
  const [totalAuthors, setTotalAuthors] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [sortBy, setSortBy] = useState<"created_at" | "title" | "publication_year">("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pageSize = 12;

  useEffect(() => {
    getBookFilters()
      .then((res) => setCategories(res.categories))
      .catch(() => {
        // non-blocking
      });
  }, [total]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const opts = {
          page,
          pageSize,
          category: selectedCategory || undefined,
          topic: selectedTopic || undefined,
          yearFrom: yearFrom ? Number(yearFrom) : undefined,
          yearTo: yearTo ? Number(yearTo) : undefined,
          sortBy,
          sortOrder,
        };
        const res = activeQuery
          ? await searchBooks(activeQuery, opts)
          : await getBooks(opts);
        if (cancelled) return;
        setBooks(res.items);
        setTotal(res.total);
        setTotalAuthors(res.total_authors);
        setTotalPages(res.total_pages);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load catalog");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [activeQuery, page, selectedCategory, selectedTopic, yearFrom, yearTo, sortBy, sortOrder]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setActiveQuery(searchInput.trim());
  };

  const clearAllFilters = () => {
    setSearchInput("");
    setActiveQuery("");
    setSelectedCategory("");
    setSelectedTopic("");
    setYearFrom("");
    setYearTo("");
    setSortBy("created_at");
    setSortOrder("desc");
    setPage(1);
  };

  const hasFilters = Boolean(
    activeQuery || selectedCategory || selectedTopic || yearFrom || yearTo
  );

  return (
    <div className="space-y-6">
      <StatsBar totalBooks={total} totalAuthors={totalAuthors} scraperStatus={scraperStatus} />

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Book Catalog</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {hasFilters
                ? `Showing ${total} filtered result(s)`
                : "Search by title, author, or ISBN with multi-criteria filtering"}
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex w-full sm:w-96 items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, author, or ISBN..."
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 py-1.5 pl-8 pr-8 text-sm outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setActiveQuery("");
                    setPage(1);
                  }}
                  className="absolute right-2 top-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-900 dark:bg-zinc-100 px-3 py-1.5 text-sm font-medium text-white dark:text-zinc-900 hover:opacity-90"
            >
              Search
            </button>
          </form>
        </div>

        <div className="space-y-2.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500">
              <Filter className="h-3.5 w-3.5" />
              Category:
            </span>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <span className="ml-2 text-xs font-medium text-zinc-500">Year:</span>
            <input
              type="number"
              placeholder="From"
              value={yearFrom}
              onChange={(e) => {
                setYearFrom(e.target.value);
                setPage(1);
              }}
              className="w-20 rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 font-mono text-xs"
            />
            <span className="text-xs text-zinc-400">–</span>
            <input
              type="number"
              placeholder="To"
              value={yearTo}
              onChange={(e) => {
                setYearTo(e.target.value);
                setPage(1);
              }}
              className="w-20 rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 font-mono text-xs"
            />

            <span className="ml-2 text-xs font-medium text-zinc-500">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as "created_at" | "title" | "publication_year");
                setPage(1);
              }}
              className="rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs"
            >
              <option value="created_at">Date Added</option>
              <option value="title">Title</option>
              <option value="publication_year">Publication Year</option>
            </select>
            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as "asc" | "desc");
                setPage(1);
              }}
              className="rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs"
            >
              <option value="desc">Desc</option>
              <option value="asc">Asc</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="ml-auto text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 underline"
              >
                Reset All
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-100 dark:border-zinc-800">
            <span className="text-xs font-medium text-zinc-500 mr-1">Bidang / Topik:</span>
            {TOPIC_PRESETS.map((topic) => {
              const active = selectedTopic === topic;
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => {
                    setSelectedTopic(active ? "" : topic);
                    setPage(1);
                  }}
                  className={`rounded border px-2 py-0.5 text-xs transition-colors ${
                    active
                      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                      : "border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  {topic}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900"
            />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-md border border-dashed border-zinc-300 dark:border-zinc-800 p-10 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            No matching books found.
          </p>
          <p className="text-xs text-zinc-500">
            Try adjusting your search keywords, year range, or category filters.
          </p>
          {hasFilters && (
            <button
              onClick={clearAllFilters}
              className="mt-2 rounded-md border border-zinc-200 dark:border-zinc-700 px-3 py-1 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => (
            <BookCard key={book.id} book={book} onSelect={onSelectBook} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-zinc-200 dark:border-zinc-800 pt-4">
          <span className="font-mono text-xs text-zinc-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 text-xs font-medium disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 text-xs font-medium disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
