import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Copy, ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import { getDataQuality } from "../services/api";
import type { DataQualityResponse } from "../types";

interface DataQualityPageProps {
  onSelectBook: (id: number) => void;
}

export function DataQualityPage({ onSelectBook }: DataQualityPageProps) {
  const [data, setData] = useState<DataQualityResponse | null>(null);
  const [filter, setFilter] = useState<"all" | "incomplete" | "duplicates">("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getDataQuality(filter, page, 15);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data quality audit");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filter, page]);

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Data Quality Validation</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Automated audit of indexed catalog records. Flagged records are preserved for manual review.
          </p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Re-audit
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Valid Records</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{summary?.total_valid ?? 0}</p>
        </div>

        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Incomplete / Invalid</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{summary?.total_incomplete ?? 0}</p>
        </div>

        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Potential Duplicates</span>
            <Copy className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">
            {summary?.total_potential_duplicates ?? 0}
          </p>
        </div>

        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Quality Score</span>
            <ShieldCheck className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">
            {summary ? `${summary.quality_percentage}%` : "—"}
          </p>
        </div>
      </section>

      <div className="flex items-center gap-1.5">
        {(
          [
            { id: "all", label: "All Flagged" },
            { id: "incomplete", label: "Incomplete Fields" },
            { id: "duplicates", label: "Potential Duplicates" },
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
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Detected Issues</th>
                <th className="px-4 py-2.5 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-zinc-500">
                    Auditing records...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-zinc-500">
                    No flagged records for this filter.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-950/60">
                    <td className="px-4 py-3 font-mono text-zinc-500">#{item.id}</td>
                    <td className="px-4 py-3 max-w-md">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100 line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-zinc-500">{item.author ?? "Unknown author"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {item.issues.map((issue) => (
                          <span
                            key={issue}
                            className="rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-1.5 py-0.5 font-mono text-[11px] text-amber-800 dark:text-amber-300"
                          >
                            {issue}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => onSelectBook(item.id)}
                          className="rounded border border-zinc-200 dark:border-zinc-700 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          Inspect
                        </button>
                        <a
                          href={item.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                          title="Open original source"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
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
            Page {page} of {data.total_pages} ({data.total_flagged} flagged)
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
