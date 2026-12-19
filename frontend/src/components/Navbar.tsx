import { Activity, BarChart3, BookOpen, GitCompare, LayoutDashboard, Moon, ShieldCheck, Sun } from "lucide-react";

export type NavTab = "overview" | "catalog" | "monitor" | "quality" | "changes" | "analytics";

interface NavbarProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  dark: boolean;
  onToggleTheme: () => void;
  isScraping: boolean;
}

export function Navbar({
  activeTab,
  onNavigate,
  dark,
  onToggleTheme,
  isScraping,
}: NavbarProps) {
  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "catalog", label: "Book Catalog", icon: BookOpen },
    { id: "monitor", label: "Scraping Monitor", icon: Activity },
    { id: "quality", label: "Data Quality", icon: ShieldCheck },
    { id: "changes", label: "Data Changes", icon: GitCompare },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 py-3">
        <button
          onClick={() => onNavigate("overview")}
          className="flex shrink-0 items-center gap-2 text-left"
        >
          <BookOpen className="h-5 w-5 text-zinc-900 dark:text-zinc-100" />
          <span className="font-semibold tracking-tight text-sm sm:text-base text-zinc-900 dark:text-zinc-100">
            OPLIB Intelligence
          </span>
        </button>

        <div className="flex items-center gap-2 overflow-x-auto">
          <nav className="flex items-center gap-1 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 p-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{item.label}</span>
                  {item.id === "monitor" && isScraping && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            onClick={onToggleTheme}
            className="shrink-0 rounded-md border border-zinc-200 dark:border-zinc-800 p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
