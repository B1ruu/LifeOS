import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { db } from "@/db/database";
import { deriveAnalytics } from "@/domain/analytics/analytics";
import { addMinorUnits, formatMinor } from "@/domain/finance/money";
import { addCalendarDays } from "@/domain/habits/habit-schedule";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";
import { cn } from "@/lib/utils";

type RangePreset = "7d" | "30d" | "90d" | "month";

export function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const data = useLiveQuery(async () => {
    const [settings, projects, tasks, habits, habitEntries, transactions, categories] =
      await Promise.all([
        db.settings.get("local"),
        db.projects.toArray(),
        db.tasks.toArray(),
        db.habits.toArray(),
        db.habitEntries.toArray(),
        db.transactions.toArray(),
        db.categories.toArray(),
      ]);
    return {
      settings,
      projects: projects.filter((project) => !project.archivedAt),
      tasks,
      habits,
      habitEntries,
      transactions,
      categories,
    };
  });

  const timeZone =
    data?.settings?.timezone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone ??
    "UTC";
  const currency = data?.settings?.currency ?? "USD";
  const weekStartsOn = data?.settings?.weekStartsOn ?? 1;
  const today = formatDateOnlyInTimezone(new Date(), timeZone);

  const [preset, setPreset] = useState<RangePreset>("30d");
  const [startDate, setStartDate] = useState(() => addCalendarDays(today, -29));
  const [endDate, setEndDate] = useState(() => today);
  const [projectId, setProjectId] = useState(() => searchParams.get("project") ?? "");

  useEffect(() => {
    if (projectId) {
      setSearchParams({ project: projectId });
    } else {
      setSearchParams({});
    }
  }, [projectId, setSearchParams]);

  function applyPreset(next: RangePreset) {
    setPreset(next);
    setEndDate(today);
    if (next === "7d") setStartDate(addCalendarDays(today, -6));
    else if (next === "30d") setStartDate(addCalendarDays(today, -29));
    else if (next === "90d") setStartDate(addCalendarDays(today, -89));
    else setStartDate(`${today.slice(0, 7)}-01`);
  }

  const rangeValid = startDate <= endDate;

  const summary = useMemo(() => {
    if (!data || !rangeValid) return null;
    try {
      return deriveAnalytics({
        startDate,
        endDate,
        timezone: timeZone,
        weekStartsOn,
        tasks: data.tasks,
        habits: data.habits,
        habitEntries: data.habitEntries,
        transactions: data.transactions,
        ...(projectId ? { projectId } : {}),
      });
    } catch {
      return null;
    }
  }, [data, rangeValid, startDate, endDate, timeZone, weekStartsOn, projectId]);

  const spendingByCategory = useMemo(() => {
    if (!data || !rangeValid) return [];
    const nameMap = new Map<string, string>();
    for (const cat of data.categories) {
      nameMap.set(cat.id, cat.name);
    }
    const totals = new Map<string, number>();
    for (const tx of data.transactions) {
      if (tx.archivedAt || tx.type !== "expense") continue;
      if (tx.date < startDate || tx.date > endDate) continue;
      if (projectId && tx.projectId !== projectId) continue;
      const key = tx.categoryId ? nameMap.get(tx.categoryId) ?? "Unknown" : "Uncategorized";
      totals.set(key, addMinorUnits(totals.get(key) ?? 0, tx.amountMinor));
    }
    return [...totals.entries()]
      .map(([name, amountMinor]) => ({ name, amountMinor }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }, [data, rangeValid, startDate, endDate, projectId]);

  const maxCategoryMinor = spendingByCategory[0]?.amountMinor ?? 1;
  const maxCashBar = Math.max(
    summary?.incomeMinor ?? 0,
    summary?.expenseMinor ?? 0,
    1,
  );

  return (
    <div className="flex min-h-screen flex-col bg-background pb-20 md:pb-0">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-border px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
        <div className="space-y-1">
          <p className="font-grotesk text-[11px] tracking-[0.2em] text-accent">
            Cross-Module Insights
          </p>
          <h1 className="font-display text-4xl tracking-tighter text-primary md:text-5xl">
            Analytics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["7d", "30d", "90d", "month"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => applyPreset(item)}
              className={cn(
                "h-9 border px-3 font-grotesk text-[11px] transition-colors cursor-pointer",
                preset === item
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border-strong text-text-muted hover:text-text-primary",
              )}
            >
              {item === "month" ? "This Month" : item.toUpperCase()}
            </button>
          ))}
          <select
            aria-label="Filter by project"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            className="h-9 border border-border-strong bg-surface px-3 text-xs text-text-primary outline-none focus:border-primary"
          >
            <option value="">All Projects</option>
            {(data?.projects ?? []).map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Date range strip */}
      <div className="flex flex-wrap items-center gap-3 border-b border-border bg-surface/20 px-6 py-3 md:px-10">
        <span className="font-grotesk text-[10px] text-text-muted">Range</span>
        <input
          type="date"
          aria-label="Start date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          className="h-9 border border-border-strong bg-background px-2 font-mono-num text-xs text-text-primary outline-none focus:border-primary"
        />
        <span className="font-grotesk text-[10px] text-text-off">to</span>
        <input
          type="date"
          aria-label="End date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          className="h-9 border border-border-strong bg-background px-2 font-mono-num text-xs text-text-primary outline-none focus:border-primary"
        />
        {!rangeValid && (
          <span className="text-xs text-danger">Start date must be on or before end date.</span>
        )}
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 border-b border-border md:grid-cols-3 lg:grid-cols-6">
        <div className="flex flex-col gap-1 border-r border-b border-border p-6 lg:border-b-0">
          <span className="font-grotesk text-[10px] text-text-muted">Completed Tasks</span>
          <span className="font-mono-num text-2xl text-primary">
            {summary ? summary.completedTasks : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 border-b border-border p-6 md:border-r lg:border-b-0">
          <span className="font-grotesk text-[10px] text-text-muted">Open Tasks</span>
          <span className="font-mono-num text-2xl text-text-secondary">
            {summary ? summary.openTasks : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 border-r border-b border-border p-6 lg:border-b-0">
          <span className="font-grotesk text-[10px] text-text-muted">Habit Rate</span>
          <span className="font-mono-num text-2xl text-accent">
            {summary ? `${summary.habitCompletionRatePercent}%` : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 border-b border-border p-6 lg:border-r lg:border-b-0">
          <span className="font-grotesk text-[10px] text-text-muted">Income</span>
          <span className="font-mono-num text-2xl text-success">
            {summary ? formatMinor(summary.incomeMinor, currency) : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 border-r border-border p-6">
          <span className="font-grotesk text-[10px] text-text-muted">Expenses</span>
          <span className="font-mono-num text-2xl text-danger">
            {summary ? formatMinor(summary.expenseMinor, currency) : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-6">
          <span className="font-grotesk text-[10px] text-text-muted">Net Cash Flow</span>
          <span
            className={cn(
              "font-mono-num text-2xl",
              (summary?.netCashFlowMinor ?? 0) >= 0 ? "text-primary" : "text-danger",
            )}
          >
            {summary ? formatMinor(summary.netCashFlowMinor, currency) : "—"}
          </span>
        </div>
      </section>

      {/* Breakdown Panels */}
      <main className="grid flex-1 grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
        {/* Cash Flow & Habits */}
        <section className="space-y-8 p-6 md:p-10">
          <div className="space-y-4">
            <h2 className="font-grotesk text-[11px] tracking-widest text-text-muted">
              Cash Flow Comparison
            </h2>
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between font-mono-num text-xs">
                  <span className="text-text-secondary">Income</span>
                  <span className="text-success">
                    {summary ? formatMinor(summary.incomeMinor, currency) : "—"}
                  </span>
                </div>
                <div className="h-2 w-full bg-surface-raised">
                  <div
                    className="h-full bg-success transition-all"
                    style={{
                      width: `${summary ? (summary.incomeMinor / maxCashBar) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between font-mono-num text-xs">
                  <span className="text-text-secondary">Expenses</span>
                  <span className="text-danger">
                    {summary ? formatMinor(summary.expenseMinor, currency) : "—"}
                  </span>
                </div>
                <div className="h-2 w-full bg-surface-raised">
                  <div
                    className="h-full bg-danger transition-all"
                    style={{
                      width: `${summary ? (summary.expenseMinor / maxCashBar) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-border pt-8">
            <h2 className="font-grotesk text-[11px] tracking-widest text-text-muted">
              Habit Consistency
            </h2>
            <div className="flex items-baseline justify-between font-mono-num">
              <span className="text-3xl text-primary">
                {summary ? `${summary.habitCompletionRatePercent}%` : "—"}
              </span>
              <span className="text-xs text-text-muted">
                {summary
                  ? `${summary.completedHabitCheckIns} / ${summary.scheduledHabitTarget} check-ins`
                  : "—"}
              </span>
            </div>
            <div className="h-2 w-full bg-surface-raised">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${summary?.habitCompletionRatePercent ?? 0}%` }}
              />
            </div>
          </div>
        </section>

        {/* Spending by Category */}
        <section className="space-y-6 p-6 md:p-10">
          <h2 className="font-grotesk text-[11px] tracking-widest text-text-muted">
            Expenses by Category
          </h2>
          {spendingByCategory.length === 0 ? (
            <div className="border border-dashed border-border p-10 text-center font-grotesk text-text-off">
              No expense entries in range
            </div>
          ) : (
            <div className="space-y-4">
              {spendingByCategory.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex justify-between font-mono-num text-xs">
                    <span className="text-text-secondary">{item.name}</span>
                    <span className="text-primary">
                      {formatMinor(item.amountMinor, currency)}
                    </span>
                  </div>
                  <div className="h-[3px] w-full bg-surface-raised">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${(item.amountMinor / maxCategoryMinor) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
