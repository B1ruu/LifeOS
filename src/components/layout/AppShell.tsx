import {
  BarChart3,
  BookMarked,
  CheckCircle2,
  Compass,
  Flame,
  FolderKanban,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  SlidersHorizontal,
  Wallet,
  WifiOff,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/overview", label: "Overview", icon: Compass },
  { to: "/tasks", label: "Tasks", icon: CheckCircle2 },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/habits", label: "Habits", icon: Flame },
  { to: "/finance", label: "Finance", icon: Wallet },
  { to: "/vault", label: "Vault", icon: BookMarked },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: SlidersHorizontal },
] as const;

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  return (
    <div className="flex min-h-screen bg-background text-text-primary">
      {/* Desktop Navigation Side Bar - Rules-based Grid Layout */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-background transition-[width] duration-200 md:flex",
          collapsed ? "w-[68px]" : "w-64",
        )}
      >
        {/* Brand Row - Retool Style Hairline Box */}
        <div className="flex h-20 items-center justify-between border-b border-border px-6">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <span className="font-display text-2xl tracking-tighter text-primary">
                LifeOS
              </span>
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-text-muted hover:text-text-primary rounded-none"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Command Palette Trigger - Retool Style Field */}
        <div className="p-4 border-b border-border">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
            className={cn(
              "flex w-full items-center gap-3 bg-surface px-3 py-2 text-[13px] text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50 cursor-pointer border border-border-strong",
              collapsed && "justify-center px-0 border-none bg-transparent",
            )}
          >
            <Search className="h-4 w-4 shrink-0 text-text-muted" />
            {!collapsed && (
              <span className="flex-1 text-left uppercase tracking-tight">Search or capture…</span>
            )}
          </button>
        </div>

        {/* Primary Links - Vertical Grid Rows */}
        <nav className="flex flex-1 flex-col divide-y divide-border overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "group relative flex h-14 shrink-0 items-center gap-4 px-6 text-[13px] font-normal uppercase tracking-wide transition-all focus-visible:outline-none focus-visible:bg-surface-raised",
                  isActive
                    ? "bg-surface-raised text-primary"
                    : "text-text-secondary hover:bg-surface-raised hover:text-text-primary",
                  collapsed && "justify-center px-0",
                )
              }
              title={collapsed ? label : undefined}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive
                        ? "text-primary"
                        : "text-text-muted group-hover:text-text-secondary",
                    )}
                  />
                  {!collapsed && <span>{label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer Status - Flat Grid Item */}
        <div className="mt-auto border-t border-border px-6 py-4">
          {!isOnline ? (
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-warning">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>Offline</span>}
            </div>
          ) : (
            !collapsed && (
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-text-muted font-mono-num">
                <span className="h-1 w-1 bg-success" />
                Local-First Workspace
              </div>
            )
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header - Ruled */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-background px-4 md:hidden">
          <div className="flex items-center gap-2">
            <span className="font-display text-xl tracking-tighter">LifeOS</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <main id="main-content" className="flex-1 bg-background">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation - Ruled Grid */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-20 flex h-16 items-center divide-x divide-border overflow-x-auto border-t border-border bg-background md:hidden"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                "flex min-w-[68px] flex-1 flex-col items-center justify-center gap-1 py-1 text-[10px] uppercase tracking-tighter transition-colors",
                isActive ? "bg-surface-raised text-primary" : "text-text-muted",
              )
            }
          >
            <Icon className="h-4 w-4" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
