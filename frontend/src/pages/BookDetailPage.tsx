import { useEffect, useState } from "react";
import { ArrowLeft, Book as BookIcon, ExternalLink } from "lucide-react";
import { getBookById } from "../services/api";
import type { Book } from "../types";

interface BookDetailPageProps {
  bookId: number;
  onBack: () => void;
}

export function BookDetailPage({ bookId, onBack }: BookDetailPageProps) {
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getBookById(bookId);
        if (!cancelled) setBook(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load book details");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-32 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-80 animate-pulse rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900" />
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="space-y-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Catalog
        </button>
        <div className="rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300">
          {error ?? "Book not found."}
        </div>
      </div>
    );
  }

  const rows: Array<{ label: string; value: string }> = [
    { label: "Author", value: book.author ?? "—" },
    { label: "Publisher", value: book.publisher ?? "—" },
    {
      label: "Publication Year",
      value: book.publication_year ? String(book.publication_year) : "—",
    },
    { label: "ISBN", value: book.isbn ?? "—" },
    { label: "Category", value: book.category ?? "—" },
    { label: "Subject / Keywords", value: book.subject ?? "—" },
    {
      label: "Last Scraped",
      value: book.last_scraped_at ? new Date(book.last_scraped_at).toLocaleString() : "—",
    },
  ];

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Catalog
      </button>

      <div className="grid gap-6 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 md:grid-cols-[240px_1fr]">
        <div className="flex h-72 items-center justify-center overflow-hidden rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950">
          {book.cover_url ? (
            <img
              src={book.cover_url}
              alt={book.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <BookIcon className="h-12 w-12 text-zinc-400" />
          )}
        </div>

        <div className="flex flex-col justify-between space-y-6">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded border border-zinc-200 dark:border-zinc-700 px-2 py-0.5 font-mono text-xs text-zinc-600 dark:text-zinc-400">
                {book.category ?? "Uncategorized"}
              </span>
              <span className="font-mono text-xs text-zinc-500">ID #{book.id}</span>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {book.title}
            </h1>

            <dl className="mt-5 divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-b border-zinc-100 dark:border-zinc-800">
              {rows.map((row) => (
                <div key={row.label} className="grid grid-cols-3 gap-4 py-2.5 text-sm">
                  <dt className="font-medium text-zinc-500 dark:text-zinc-400">{row.label}</dt>
                  <dd className="col-span-2 font-mono text-xs sm:text-sm text-zinc-900 dark:text-zinc-100">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="max-w-md truncate font-mono text-xs text-zinc-500">
              {book.source_url}
            </span>
            <a
              href={book.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-xs font-medium text-white dark:text-zinc-900 hover:opacity-90"
            >
              Open Original Source
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
