import { useCallback, useEffect, useState } from "react";
import { Navbar, type NavTab } from "./components/Navbar";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { BookDetailPage } from "./pages/BookDetailPage";
import { CatalogPage } from "./pages/CatalogPage";
import { DataChangesPage } from "./pages/DataChangesPage";
import { DataQualityPage } from "./pages/DataQualityPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ScraperMonitorPage } from "./pages/ScraperMonitorPage";
import { getScraperStatus } from "./services/api";
import type { ScraperStatus } from "./types";

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("telu-theme") === "dark");
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [selectedBookId, setSelectedBookId] = useState<number | null>(null);
  const [scraperStatus, setScraperStatus] = useState<ScraperStatus | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("telu-theme", dark ? "dark" : "light");
  }, [dark]);

  const refreshScraperStatus = useCallback(async () => {
    try {
      const data = await getScraperStatus();
      setScraperStatus(data);
    } catch {
      // keep previous status when backend is temporarily unreachable
    }
  }, []);

  useEffect(() => {
    refreshScraperStatus();
  }, [refreshScraperStatus]);

  useEffect(() => {
    if (!scraperStatus?.is_running) return;
    const timer = setInterval(refreshScraperStatus, 3000);
    return () => clearInterval(timer);
  }, [scraperStatus?.is_running, refreshScraperStatus]);

  const handleNavigate = (tab: NavTab) => {
    setActiveTab(tab);
    setSelectedBookId(null);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Navbar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        dark={dark}
        onToggleTheme={() => setDark((prev) => !prev)}
        isScraping={scraperStatus?.is_running ?? false}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        {selectedBookId !== null ? (
          <BookDetailPage
            bookId={selectedBookId}
            onBack={() => setSelectedBookId(null)}
          />
        ) : activeTab === "overview" ? (
          <OverviewPage
            scraperStatus={scraperStatus}
            onSelectBook={(id) => setSelectedBookId(id)}
            onNavigate={handleNavigate}
          />
        ) : activeTab === "catalog" ? (
          <CatalogPage
            scraperStatus={scraperStatus}
            onSelectBook={(id) => setSelectedBookId(id)}
          />
        ) : activeTab === "quality" ? (
          <DataQualityPage onSelectBook={(id) => setSelectedBookId(id)} />
        ) : activeTab === "changes" ? (
          <DataChangesPage onSelectBook={(id) => setSelectedBookId(id)} />
        ) : activeTab === "analytics" ? (
          <AnalyticsPage />
        ) : (
          <ScraperMonitorPage
            status={scraperStatus}
            onRefreshStatus={refreshScraperStatus}
          />
        )}
      </main>
    </div>
  );
}
