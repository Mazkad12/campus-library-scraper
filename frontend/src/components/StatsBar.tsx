import { Activity, BookMarked, Clock, Users } from "lucide-react";
import type { ScraperStatus } from "../types";

interface StatsBarProps {
  totalBooks: number;
  totalAuthors: number;
  scraperStatus: ScraperStatus | null;
}

function formatRelativeOrDate(iso: string | undefined | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString();
}

export function StatsBar({ totalBooks, totalAuthors, scraperStatus }: StatsBarProps) {
  const isRunning = scraperStatus?.is_running ?? false;
  const lastRun = scraperStatus?.last_run;

  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <span>Indexed Books</span>
          <BookMarked className="h-4 w-4" />
        </div>
        <p className="mt-2 font-mono text-2xl font-semibold tracking-tight">{totalBooks}</p>
      </div>

      <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <span>Unique Authors</span>
          <Users className="h-4 w-4" />
        </div>
        <p className="mt-2 font-mono text-2xl font-semibold tracking-tight">{totalAuthors}</p>
      </div>

      <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <span>Scraper Status</span>
          <Activity className="h-4 w-4" />
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              isRunning
                ? "bg-emerald-500 animate-pulse"
                : lastRun?.status === "failed"
                  ? "bg-red-500"
                  : "bg-zinc-400"
            }`}
          />
          <span className="font-mono text-sm font-medium capitalize">
            {isRunning ? "running" : lastRun?.status ?? "idle"}
          </span>
        </div>
      </div>

      <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <span>Last Activity</span>
          <Clock className="h-4 w-4" />
        </div>
        <p className="mt-2.5 truncate font-mono text-xs text-zinc-700 dark:text-zinc-300">
          {formatRelativeOrDate(lastRun?.finished_at ?? lastRun?.started_at)}
        </p>
      </div>
    </section>
  );
}
