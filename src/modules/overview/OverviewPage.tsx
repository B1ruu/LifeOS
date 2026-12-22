import { useLiveQuery } from "dexie-react-hooks";
import { Check, Pin, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { db } from "@/db/database";
import { setHabitCheckIn } from "@/db/queries/habits";
import { completeTaskById, createTask, reopenTaskById } from "@/db/queries/tasks";
import { formatMinor } from "@/domain/finance/money";
import { summarizeTransactions } from "@/domain/finance/transaction-summary";
import { isDateScheduled } from "@/domain/habits/habit-schedule";
import { calculateProjectProgress } from "@/domain/projects/project-progress";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";
import { createId, nowIsoUtc } from "@/domain/shared/ids";
import { filterTasks } from "@/domain/tasks/task-filters";

function getGreeting(timeZone: string): string {
  try {
    const hour = Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        hour: "numeric",
        hour12: false,
      }).format(new Date()),
    );
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  } catch {
    return "Today";
  }
}

function getReadableDate(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
      month: "short",
      day: "numeric",
    }).format(new Date());
  } catch {
    return formatDateOnlyInTimezone(new Date(), "UTC");
  }
}

export function OverviewPage() {
  const [quickTitle, setQuickTitle] = useState("");
  const [quickError, setQuickError] = useState("");

  const summary = useLiveQuery(async () => {
    const [settings, projects, tasks, habits, habitEntries, transactions, notes] =
      await Promise.all([
        db.settings.get("local"),
        db.projects.toArray(),
        db.tasks.toArray(),
        db.habits.toArray(),
        db.habitEntries.toArray(),
        db.transactions.toArray(),
        db.notes.toArray(),
      ]);
    return {
      settings,
      projects: projects.filter((project) => !project.archivedAt),
      tasks,
      habits: habits.filter((habit) => !habit.archivedAt),
      habitEntries,
      transactions,
      pinnedNotes: notes
        .filter((note) => !note.archivedAt && note.pinned)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 4),
    };
  });

  const timeZone =
    summary?.settings?.timezone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone ??
    "UTC";
  const currency = summary?.settings?.currency ?? "USD";
  const todayLabel = formatDateOnlyInTimezone(new Date(), timeZone);
  const currentMonth = todayLabel.slice(0, 7);
  const greeting = getGreeting(timeZone);
  const readableDate = getReadableDate(timeZone);

  const monthCashFlow = summary
    ? summarizeTransactions(summary.transactions, currentMonth)
    : null;

  const todayTasks = summary
    ? filterTasks(summary.tasks, { view: "today", today: todayLabel, timeZone })
    : [];
  const overdueTasks = summary
    ? filterTasks(summary.tasks, { view: "overdue", today: todayLabel, timeZone })
    : [];
  const upcomingTasks = summary
    ? filterTasks(summary.tasks, { view: "upcoming", today: todayLabel, timeZone }).slice(0, 5)
    : [];
  const activeProjects = summary
    ? summary.projects.filter((project) => project.status === "active")
    : [];
  const todayHabits = summary?.habits.filter((habit) => isDateScheduled(habit.schedule, todayLabel)) ?? [];
  const checkedHabitIds = new Set(
    summary?.habitEntries
      .filter((entry) => entry.date === todayLabel && entry.completed)
      .map((entry) => entry.habitId) ?? [],
  );

  async function handleQuickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = quickTitle.trim();
    if (!title) return;
    try {
      const now = nowIsoUtc();
      await createTask({
        id: createId(),
        title,
        status: "todo",
        priority: "medium",
        dueDate: todayLabel,
        position: Date.now(),
        tags: [],
        createdAt: now,
        updatedAt: now,
      });
      setQuickTitle("");
      setQuickError("");
    } catch (cause) {
      setQuickError(cause instanceof Error ? cause.message : "Could not add task");
    }
  }

  return (
    <div className="hairline-grid grid-cols-1 md:grid-cols-12 min-h-full bg-background overflow-hidden pb-20 md:pb-0">
      {/* Header Area - Row 1, Full Width */}
      <header className="md:col-span-12 flex flex-col md:flex-row md:items-center justify-between gap-6 p-10 bg-background border-b border-border">
        <div className="space-y-1">
          <p className="font-grotesk text-accent tracking-[0.2em]">
            {readableDate}
          </p>
          <h1 className="font-display text-5xl md:text-6xl text-primary leading-[1.05]">
            {greeting}.
          </h1>
        </div>

        {/* Retool-style Prompt Box Quick Capture */}
        <div className="relative group w-full md:w-96">
           <form
            onSubmit={(event) => void handleQuickAdd(event)}
            className="flex flex-col"
          >
            <div className="relative">
              <input
                id="overview-quick-task"
                value={quickTitle}
                onChange={(event) => setQuickTitle(event.target.value)}
                maxLength={200}
                placeholder="Capture task for today…"
                className="w-full h-14 bg-primary text-[#151515] placeholder:text-[#151515]/50 px-5 pr-14 text-base font-medium rounded-2xl border-none outline-none focus:ring-0"
              />
              <button
                type="submit"
                className="absolute right-2.5 top-2.5 h-9 w-9 bg-accent rounded-full flex items-center justify-center text-primary transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                aria-label="Add task"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </form>
          {quickError && (
            <p role="alert" className="absolute top-full mt-2 text-xs text-danger">
              {quickError}
            </p>
          )}
        </div>
      </header>

      {/* Pulse Strip - Row 2, Full Width */}
      <section
        aria-label="Daily summary"
        className="md:col-span-12 grid grid-cols-2 md:grid-cols-5 bg-background border-b border-border"
      >
        <Link to="/tasks" className="flex flex-col gap-2 p-6 hover:bg-surface-raised transition-colors border-r border-border">
          <span className="font-grotesk text-text-muted">Due Today</span>
          <span className="font-mono-num text-3xl font-normal text-primary">
            {summary ? todayTasks.length : "—"}
          </span>
        </Link>
        <Link to="/tasks?view=overdue" className="flex flex-col gap-2 p-6 hover:bg-surface-raised transition-colors border-r border-border">
          <span className="font-grotesk text-text-muted">Overdue</span>
          <span className={`font-mono-num text-3xl font-normal ${overdueTasks.length > 0 ? "text-danger" : "text-primary"}`}>
            {summary ? overdueTasks.length : "—"}
          </span>
        </Link>
        <Link to="/habits" className="flex flex-col gap-2 p-6 hover:bg-surface-raised transition-colors border-r border-border">
          <span className="font-grotesk text-text-muted">Habits</span>
          <span className="font-mono-num text-3xl font-normal text-primary">
            {summary ? `${todayHabits.filter((habit) => checkedHabitIds.has(habit.id)).length}/${todayHabits.length}` : "—"}
          </span>
        </Link>
        <Link to="/projects" className="flex flex-col gap-2 p-6 hover:bg-surface-raised transition-colors border-r border-border">
          <span className="font-grotesk text-text-muted">Active</span>
          <span className="font-mono-num text-3xl font-normal text-primary">
            {summary ? activeProjects.length : "—"}
          </span>
        </Link>
        <Link to="/finance" className="col-span-2 md:col-span-1 flex flex-col gap-2 p-6 hover:bg-surface-raised transition-colors">
          <span className="font-grotesk text-text-muted">Net Cash ({currentMonth})</span>
          <span className={`font-mono-num text-2xl font-normal ${(monthCashFlow?.netCashFlowMinor ?? 0) >= 0 ? "text-success" : "text-danger"}`}>
            {monthCashFlow ? formatMinor(monthCashFlow.netCashFlowMinor, currency) : "—"}
          </span>
        </Link>
      </section>

      {/* Main Grid Workspace */}
      <div className="md:col-span-7 flex flex-col divide-y divide-border border-r border-border">
        {/* Overdue Section */}
        {overdueTasks.length > 0 && (
          <section className="p-8 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-grotesk text-danger tracking-widest">System Alert: Overdue</h2>
              <Link to="/tasks?view=overdue" className="font-grotesk text-text-muted hover:text-text-primary transition-colors">View All</Link>
            </div>
            <div className="divide-y divide-border-strong border border-border-strong">
              {overdueTasks.map((task) => (
                <div key={task.id} className="flex items-center h-14 px-4 bg-background group hover:bg-surface-raised/50 transition-colors">
                  <button
                    onClick={() => void completeTaskById(task.id)}
                    className="h-5 w-5 rounded-full border border-danger/40 hover:border-danger hover:bg-danger/10 transition-colors flex items-center justify-center cursor-pointer"
                    aria-label={`Complete ${task.title}`}
                  />
                  <span className="ml-4 flex-1 text-sm text-danger/90 truncate">{task.title}</span>
                  <span className="font-mono-num text-[11px] text-danger/50">{task.dueDate}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Today Section */}
        <section className="p-8 space-y-6 bg-background">
          <div className="flex items-center justify-between">
            <h2 className="font-grotesk text-text-muted tracking-widest">Today's Focus</h2>
            <Link to="/tasks" className="font-grotesk text-text-muted hover:text-text-primary transition-colors">Schedule</Link>
          </div>
          {summary === undefined ? (
             <div className="h-40 flex items-center justify-center border border-dashed border-border text-text-muted text-sm">System loading…</div>
          ) : todayTasks.length === 0 ? (
            <div className="h-40 flex items-center justify-center border border-dashed border-border text-text-muted text-sm uppercase tracking-tighter">Clear slate. Capture above.</div>
          ) : (
            <div className="divide-y divide-border border border-border">
              {todayTasks.map((task) => {
                const isDone = task.status === "done";
                return (
                  <div key={task.id} className="flex items-center h-14 px-4 bg-background hover:bg-surface-raised/30 transition-colors">
                    <button
                      onClick={() => void (isDone ? reopenTaskById(task.id) : completeTaskById(task.id))}
                      className={`h-5 w-5 rounded-full border transition-all flex items-center justify-center cursor-pointer ${
                        isDone ? "bg-primary border-primary text-[#151515]" : "border-border-strong hover:border-primary"
                      }`}
                      aria-label={isDone ? "Reopen" : "Complete"}
                    >
                      {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                    </button>
                    <span className={`ml-4 flex-1 text-sm truncate ${isDone ? "text-text-off line-through" : "text-text-primary"}`}>{task.title}</span>
                    <span className="font-mono-num text-[10px] text-text-off uppercase tracking-widest">{task.priority}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Section */}
        <section className="p-8 space-y-6 bg-background">
          <h2 className="font-grotesk text-text-muted tracking-widest">Queued Deadlines</h2>
          <div className="divide-y divide-border border border-border">
             {upcomingTasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between h-12 px-4 bg-background">
                  <span className="text-sm text-text-secondary truncate">{task.title}</span>
                  <span className="font-mono-num text-[11px] text-text-off">{task.dueDate}</span>
                </div>
              ))}
          </div>
        </section>
      </div>

      {/* Right Column (5/12): Habits, Projects & Pinned Notes */}
      <div className="md:col-span-5 flex flex-col divide-y divide-border">
        {/* Habits Sidebar */}
        <section className="p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-grotesk text-text-muted tracking-widest">Daily Routines</h2>
            <Link to="/habits" className="font-grotesk text-text-muted hover:text-text-primary transition-colors">Manage</Link>
          </div>
          <div className="grid gap-2">
            {todayHabits.map((habit) => {
              const checked = checkedHabitIds.has(habit.id);
              return (
                <button
                  key={habit.id}
                  aria-pressed={checked}
                  onClick={() => void setHabitCheckIn(habit.id, todayLabel, !checked)}
                  className={`flex items-center justify-between p-4 border transition-colors group cursor-pointer ${
                    checked ? "bg-primary/5 border-primary/20 text-primary" : "bg-background border-border hover:border-border-strong text-text-secondary"
                  }`}
                >
                  <span className={`text-sm font-normal ${checked ? "line-through opacity-60" : "group-hover:text-text-primary"}`}>{habit.name}</span>
                  <div className={`h-4 w-4 rounded-full border transition-all flex items-center justify-center ${
                    checked ? "bg-primary border-primary text-[#151515]" : "border-border-strong"
                  }`}>
                    {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Projects Sidebar */}
        <section className="p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-grotesk text-text-muted tracking-widest">Active Portfolios</h2>
            <Link to="/projects" className="font-grotesk text-text-muted hover:text-text-primary transition-colors">All Projects</Link>
          </div>
          <div className="grid gap-4">
            {activeProjects.map((project) => {
               const progress = calculateProjectProgress(
                  summary?.tasks.filter((task) => task.projectId === project.id) ?? [],
                );
              return (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="block p-5 border border-border bg-background hover:bg-surface-raised transition-colors group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-normal text-text-secondary group-hover:text-text-primary transition-colors truncate">{project.name}</span>
                    <span className="font-mono-num text-[11px] text-text-off">{progress.percent ?? 0}%</span>
                  </div>
                  <div className="h-[1px] w-full bg-border-strong relative">
                    <div
                      className="absolute top-0 left-0 h-full bg-primary transition-all duration-500"
                      style={{ width: `${progress.percent ?? 0}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Pinned Notes Sidebar */}
        <section className="p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-grotesk text-text-muted tracking-widest">Pinned Notes</h2>
            <Link to="/vault" className="font-grotesk text-text-muted hover:text-text-primary transition-colors">Open Vault</Link>
          </div>
          {(summary?.pinnedNotes.length ?? 0) === 0 ? (
            <div className="border border-dashed border-border p-6 text-center font-grotesk text-[10px] text-text-off">
              No pinned notes
            </div>
          ) : (
            <div className="divide-y divide-border border border-border">
              {summary?.pinnedNotes.map((note) => (
                <Link
                  key={note.id}
                  to="/vault"
                  className="flex items-center gap-3 p-4 hover:bg-surface-raised/40 transition-colors"
                >
                  <Pin className="h-3.5 w-3.5 shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 truncate text-sm text-text-secondary">
                    {note.title}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
