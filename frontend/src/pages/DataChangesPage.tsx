import { useEffect, useState } from "react";
import { AlertCircle, Check, ChevronLeft, ChevronRight, GitCompare, PlusCircle, RefreshCw } from "lucide-react";
import { checkBookAvailability, getBookChanges, verifyChange } from "../services/api";
import type { BookChangesResponse } from "../types";

interface DataChangesPageProps {
  onSelectBook: (id: number) => void;
}

export function DataChangesPage({ onSelectBook }: DataChangesPageProps) {
  const [data, setData] = useState<BookChangesResponse | null>(null);
  const [filter, setFilter] = useState<"all" | "new" | "updated" | "missing">("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getBookChanges(filter, page, 20);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load change history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filter, page]);

  const handleVerify = async (changeId: number) => {
    setError(null);
    try {
      await verifyChange(changeId);
      setFeedback(`Change #${changeId} marked as verified.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to verify change");
    }
  };

  const handleCheckAvailability = async (bookId: number) => {
    setError(null);
    try {
      const res = await checkBookAvailability(bookId);
      setFeedback(
        `Book #${res.book_id} status: ${res.availability_status} (HTTP ${res.http_status})`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Availability check failed");
    }
  };

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Data Change Detection</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Tracks newly discovered books, metadata updates (old vs new), and unavailable source URLs.
          </p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {feedback && (
        <div className="rounded-md border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>New Books Detected</span>
            <PlusCircle className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{summary?.new_count ?? 0}</p>
        </div>

        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Metadata Updates</span>
            <GitCompare className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{summary?.updated_count ?? 0}</p>
        </div>

        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Possibly Unavailable</span>
            <AlertCircle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{summary?.missing_count ?? 0}</p>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "all", label: "All Changes" },
            { id: "new", label: "New" },
            { id: "updated", label: "Updated" },
            { id: "missing", label: "Possibly Unavailable" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setFilter(tab.id);
              setPage(1);
            }}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === tab.id
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 font-mono text-zinc-500">
              <tr>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Book</th>
                <th className="px-4 py-2.5">Field</th>
                <th className="px-4 py-2.5">Old → New</th>
                <th className="px-4 py-2.5">Detected</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-zinc-500">
                    Loading change history...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-zinc-500">
                    No change events recorded yet. Run a scrape job to start tracking changes.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-950/60">
                    <td className="px-4 py-3 font-mono">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] uppercase ${
                          item.change_type === "new"
                            ? "border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                            : item.change_type === "missing"
                              ? "border-red-300 dark:border-red-800 text-red-700 dark:text-red-300"
                              : "border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {item.change_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <button
                        onClick={() => onSelectBook(item.book_id)}
                        className="text-left font-medium text-zinc-900 dark:text-zinc-100 hover:underline line-clamp-1"
                      >
                        {item.book_title}
                      </button>
                      <span className="font-mono text-[11px] text-zinc-500">
                        Book #{item.book_id} · {item.availability_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-600 dark:text-zinc-400">
                      {item.field_name ?? "—"}
                    </td>
                    <td className="px-4 py-3 max-w-sm font-mono text-[11px]">
                      {item.change_type === "new" ? (
                        <span className="text-emerald-700 dark:text-emerald-400 line-clamp-1">
                          + {item.new_value}
                        </span>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="text-zinc-500 line-through line-clamp-1">
                            {item.old_value ?? "NULL"}
                          </div>
                          <div className="text-zinc-900 dark:text-zinc-100 line-clamp-1">
                            → {item.new_value ?? "NULL"}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-500 whitespace-nowrap">
                      {new Date(item.detected_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleCheckAvailability(item.book_id)}
                          className="rounded border border-zinc-200 dark:border-zinc-700 px-2 py-1 text-[11px] hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          Check URL
                        </button>
                        {item.verified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                            <Check className="h-3 w-3" />
                            Verified
                          </span>
                        ) : (
                          <button
                            onClick={() => handleVerify(item.id)}
                            className="rounded bg-zinc-900 dark:bg-zinc-100 px-2 py-1 text-[11px] font-medium text-white dark:text-zinc-900 hover:opacity-90"
                          >
                            Verify
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {data && data.total_pages > 1 && (
        <div className="flex items-center justify-between border-t border-zinc-200 dark:border-zinc-800 pt-4">
          <span className="font-mono text-xs text-zinc-500">
            Page {page} of {data.total_pages}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
              disabled={page >= data.total_pages}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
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
