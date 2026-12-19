import { useEffect, useState } from "react";
import { AlertCircle, Play, RefreshCw, Square, X } from "lucide-react";
import { getScraperHistory, runScraper, stopScraper } from "../services/api";
import type { ScrapeRun, ScraperStatus } from "../types";

interface ScraperMonitorPageProps {
  status: ScraperStatus | null;
  onRefreshStatus: () => Promise<void>;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return "—";
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return `${mins}m ${rem}s`;
}

function getDisplayStatus(run: ScrapeRun | null | undefined): {
  label: string;
  tone: string;
} {
  if (!run) return { label: "Idle", tone: "border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400" };
  if (run.status === "running") {
    return { label: "Running", tone: "border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300" };
  }
  if (run.status === "failed") {
    return { label: "Failed", tone: "border-red-300 dark:border-red-800 text-red-700 dark:text-red-300" };
  }
  if (run.status === "stopped") {
    return { label: "Stopped", tone: "border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300" };
  }
  if (run.failed_requests > 0 && run.records_collected > 0) {
    return { label: "Partial Success", tone: "border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300" };
  }
  return { label: "Success", tone: "border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300" };
}

export function ScraperMonitorPage({ status, onRefreshStatus }: ScraperMonitorPageProps) {
  const [history, setHistory] = useState<ScrapeRun[]>([]);
  const [mode, setMode] = useState<"mock" | "live">(
    status?.scraper_enabled ? "live" : "mock"
  );
  const [maxPages, setMaxPages] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedRunLog, setSelectedRunLog] = useState<ScrapeRun | null>(null);

  useEffect(() => {
    if (status?.scraper_enabled) {
      setMode("live");
    }
  }, [status?.scraper_enabled]);

  const loadHistory = async () => {
    try {
      const data = await getScraperHistory(20);
      setHistory(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scraper history");
    }
  };

  useEffect(() => {
    loadHistory();
  }, [status?.is_running, status?.last_run?.id]);

  const handleRun = async () => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await runScraper(mode, maxPages);
      setFeedback(res.message);
      await onRefreshStatus();
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start scraper");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStop = async () => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await stopScraper();
      setFeedback(res.message);
      await onRefreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to stop scraper");
    } finally {
      setSubmitting(false);
    }
  };

  const currentRun = status?.active_run ?? status?.last_run;
  const badge = getDisplayStatus(currentRun);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Scraping Monitor</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Sequential crawler controller (max 20 pages/run, 5s delay, single active job).
          </p>
        </div>

        <button
          onClick={() => {
            onRefreshStatus();
            loadHistory();
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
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

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold">Manual Trigger</h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as "mock" | "live")}
                disabled={status?.is_running}
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-1.5 text-sm"
              >
                <option value="live" disabled={!status?.scraper_enabled}>
                  Live (Open Library Tel-U){!status?.scraper_enabled ? " — Disabled in .env" : ""}
                </option>
                <option value="mock">Mock (Offline Test Fixtures)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                Max Pages (1–20)
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={maxPages}
                onChange={(e) => setMaxPages(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
                disabled={status?.is_running}
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-1.5 font-mono text-sm"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={handleRun}
                disabled={submitting || status?.is_running}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 px-3 py-2 text-xs font-medium text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                Start Job
              </button>
              <button
                onClick={handleStop}
                disabled={submitting || !status?.is_running}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {status?.is_running ? "Active Job" : "Latest Job Summary"}
            </h2>
            <span className={`rounded border px-2 py-0.5 font-mono text-xs ${badge.tone}`}>
              {badge.label}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded border border-zinc-100 dark:border-zinc-800 p-3">
              <span className="text-[11px] text-zinc-500">Pages Processed</span>
              <p className="mt-1 font-mono text-lg font-semibold">
                {currentRun?.pages_processed ?? 0}
              </p>
            </div>
            <div className="rounded border border-zinc-100 dark:border-zinc-800 p-3">
              <span className="text-[11px] text-zinc-500">Records Found</span>
              <p className="mt-1 font-mono text-lg font-semibold">
                {currentRun?.records_collected ?? 0}
              </p>
            </div>
            <div className="rounded border border-zinc-100 dark:border-zinc-800 p-3">
              <span className="text-[11px] text-zinc-500">New Records</span>
              <p className="mt-1 font-mono text-lg font-semibold">
                {currentRun?.new_records ?? 0}
              </p>
            </div>
            <div className="rounded border border-zinc-100 dark:border-zinc-800 p-3">
              <span className="text-[11px] text-zinc-500">Duplicates</span>
              <p className="mt-1 font-mono text-lg font-semibold">
                {currentRun?.duplicate_records ?? 0}
              </p>
            </div>
            <div className="rounded border border-zinc-100 dark:border-zinc-800 p-3">
              <span className="text-[11px] text-zinc-500">Failed Requests</span>
              <p className="mt-1 font-mono text-lg font-semibold">
                {currentRun?.failed_requests ?? 0}
              </p>
            </div>
            <div className="rounded border border-zinc-100 dark:border-zinc-800 p-3">
              <span className="text-[11px] text-zinc-500">Duration</span>
              <p className="mt-1 font-mono text-lg font-semibold">
                {formatDuration(currentRun?.duration_seconds)}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs font-mono text-zinc-500">
            <span>Started: {formatDate(currentRun?.started_at)}</span>
            <span>Finished: {formatDate(currentRun?.finished_at)}</span>
          </div>
        </div>
      </div>

      {selectedRunLog && (
        <div className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <AlertCircle className="h-4 w-4 text-zinc-500" />
              Run #{selectedRunLog.id} Log Details ({getDisplayStatus(selectedRunLog).label})
            </span>
            <button
              onClick={() => setSelectedRunLog(null)}
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label="Close log"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <pre className="overflow-x-auto rounded bg-zinc-50 dark:bg-zinc-950 p-3 font-mono text-xs text-zinc-700 dark:text-zinc-300">
            {selectedRunLog.error_message
              ? selectedRunLog.error_message
              : `No errors recorded. Processed ${selectedRunLog.pages_processed} page(s), collected ${selectedRunLog.records_collected} record(s) in ${formatDuration(selectedRunLog.duration_seconds)}.`}
          </pre>
        </div>
      )}

      <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3">
          <h2 className="text-sm font-semibold">Run History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 font-mono text-zinc-500">
              <tr>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Mode</th>
                <th className="px-4 py-2.5">Found</th>
                <th className="px-4 py-2.5">New / Dup</th>
                <th className="px-4 py-2.5">Failed</th>
                <th className="px-4 py-2.5">Duration</th>
                <th className="px-4 py-2.5">Started</th>
                <th className="px-4 py-2.5">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 font-mono">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-zinc-500">
                    No scraping runs recorded yet.
                  </td>
                </tr>
              ) : (
                history.map((run) => {
                  const runBadge = getDisplayStatus(run);
                  return (
                    <tr key={run.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-950/60">
                      <td className="px-4 py-2.5">#{run.id}</td>
                      <td className="px-4 py-2.5">
                        <span className={`rounded border px-1.5 py-0.5 text-[11px] ${runBadge.tone}`}>
                          {runBadge.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 uppercase">{run.mode}</td>
                      <td className="px-4 py-2.5">{run.records_collected}</td>
                      <td className="px-4 py-2.5">
                        {run.new_records} / {run.duplicate_records}
                      </td>
                      <td className="px-4 py-2.5">{run.failed_requests}</td>
                      <td className="px-4 py-2.5">{formatDuration(run.duration_seconds)}</td>
                      <td className="px-4 py-2.5">{formatDate(run.started_at)}</td>
                      <td className="px-4 py-2.5">
                        <button
                          onClick={() => setSelectedRunLog(run)}
                          className="underline text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
