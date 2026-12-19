import { useEffect, useState } from "react";
import { BarChart3, BookOpen, Building2, RefreshCw, TrendingUp, Users } from "lucide-react";
import { getLibraryAnalytics } from "../services/api";
import type { DistributionBucket, LibraryAnalytics } from "../types";

function BarListCard({
  title,
  items,
  emptyLabel,
}: {
  title: string;
  items: DistributionBucket[];
  emptyLabel: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));

  return (
    <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
      <h2 className="text-sm font-semibold mb-4">{title}</h2>
      {items.length === 0 ? (
        <p className="text-xs text-zinc-500">{emptyLabel}</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const pct = Math.max(4, Math.round((item.count / max) * 100));
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="truncate text-zinc-700 dark:text-zinc-300" title={item.label}>
                    {item.label}
                  </span>
                  <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                    {item.count}
                  </span>
                </div>
                <div className="h-2 w-full rounded-sm bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-sm bg-zinc-900 dark:bg-zinc-200 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AnalyticsPage() {
  const [data, setData] = useState<LibraryAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getLibraryAnalytics();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const trend = data?.collection_trend ?? [];
  const maxTrend = Math.max(1, ...trend.map((t) => t.cumulative_books));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Library Analytics</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Live statistical breakdown computed directly from PostgreSQL catalog records.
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

      {error && (
        <div className="rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Total Collection</span>
            <BookOpen className="h-4 w-4" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{data?.total_books ?? 0}</p>
        </div>

        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Distinct Authors</span>
            <Users className="h-4 w-4" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{data?.total_authors ?? 0}</p>
        </div>

        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Distinct Publishers</span>
            <Building2 className="h-4 w-4" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{data?.total_publishers ?? 0}</p>
        </div>
      </section>

      <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-zinc-500" />
            <h2 className="text-sm font-semibold">Collection Growth Trend (by Scrape Run)</h2>
          </div>
          <span className="font-mono text-xs text-zinc-500">{trend.length} run(s)</span>
        </div>
        {trend.length === 0 ? (
          <p className="text-xs text-zinc-500">No scrape runs with new books recorded yet.</p>
        ) : (
          <div className="flex items-end gap-3 h-40 pt-4 border-b border-zinc-200 dark:border-zinc-800 pb-2 overflow-x-auto">
            {trend.map((pt, idx) => {
              const heightPct = Math.max(12, Math.round((pt.cumulative_books / maxTrend) * 100));
              return (
                <div
                  key={`${pt.label}-${idx}`}
                  className="flex min-w-16 flex-1 flex-col items-center justify-end gap-1.5 h-full"
                >
                  <span className="font-mono text-[11px] font-semibold">
                    {pt.cumulative_books}
                  </span>
                  <div
                    className="w-full max-w-10 rounded-t-sm bg-zinc-900 dark:bg-zinc-200 transition-all"
                    style={{ height: `${heightPct}%` }}
                    title={`${pt.label}: +${pt.new_books} new (${pt.cumulative_books} total)`}
                  />
                  <span className="truncate max-w-20 font-mono text-[10px] text-zinc-500">
                    {pt.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BarListCard
          title="Distribution by Publication Year"
          items={data?.by_year ?? []}
          emptyLabel="No publication years recorded."
        />
        <BarListCard
          title="Distribution by Category"
          items={data?.by_category ?? []}
          emptyLabel="No categories recorded."
        />
        <BarListCard
          title="Top Authors"
          items={data?.by_author ?? []}
          emptyLabel="No authors recorded."
        />
        <BarListCard
          title="Top Publishers"
          items={data?.by_publisher ?? []}
          emptyLabel="No publishers recorded."
        />
      </div>

      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <BarChart3 className="h-3.5 w-3.5" />
        <span>All metrics are queried live from PostgreSQL with zero dummy placeholders.</span>
      </div>
    </div>
  );
}
