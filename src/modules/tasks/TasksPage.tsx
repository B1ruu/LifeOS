import { useLiveQuery } from "dexie-react-hooks";
import { Archive, ArchiveRestore, Check, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { db } from "@/db/database";
import { listProjects } from "@/db/queries/projects";
import {
  archiveTask,
  completeTaskById,
  createTask,
  listTasks,
  reopenTaskById,
  restoreTask,
} from "@/db/queries/tasks";
import type { Priority } from "@/domain/schemas";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";
import { createId, nowIsoUtc } from "@/domain/shared/ids";
import { filterTasks, matchesTaskView, type TaskView } from "@/domain/tasks/task-filters";
import { cn } from "@/lib/utils";

const VIEWS: { id: TaskView; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "overdue", label: "Overdue" },
  { id: "all", label: "All" },
  { id: "completed", label: "Completed" },
  { id: "archived", label: "Archived" },
];

export function TasksPage() {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((item) => item.id === params.get("view"))?.id ?? "today";
  function setView(next: TaskView) {
    setParams(next === "today" ? {} : { view: next });
  }
  const [error, setError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);

  const data = useLiveQuery(async () => {
    const [tasks, projects, settings] = await Promise.all([
      listTasks(db, true),
      listProjects(db),
      db.settings.get("local"),
    ]);
    return {
      tasks,
      projects,
      timeZone:
        settings?.timezone ??
        Intl.DateTimeFormat().resolvedOptions().timeZone ??
        "UTC",
    };
  });

  async function add(form: FormData, today: string) {
    try {
      const now = nowIsoUtc();
      const projectId = String(form.get("projectId") ?? "");
      const created = await createTask({
        id: createId(),
        ...(projectId ? { projectId } : {}),
        title: String(form.get("title")),
        status: "todo",
        priority: String(form.get("priority")) as Priority,
        dueDate: String(form.get("dueDate") ?? "") || undefined,
        position: Date.now(),
        tags: [],
        createdAt: now,
        updatedAt: now,
      });
      if (!matchesTaskView(created, view, today)) setView("all");
      setComposerOpen(false);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create task");
    }
  }

  if (!data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-background p-12">
        <div className="flex items-center gap-3 font-mono-num text-xs uppercase tracking-wider text-text-muted">
          <span className="h-2 w-2 animate-pulse bg-accent" />
          Loading tasks…
        </div>
      </div>
    );
  }

  let today: string;
  try {
    today = formatDateOnlyInTimezone(new Date(), data.timeZone);
  } catch {
    today = formatDateOnlyInTimezone(new Date(), "UTC");
  }
  const tasks = filterTasks(data.tasks, { view, today, timeZone: data.timeZone });

  return (
    <div className="flex min-h-screen min-w-0 flex-col">
      {/* Header Area - Hairline Ruled */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border bg-background px-4 py-4 md:px-10 xl:flex-nowrap xl:py-0">
          <h1 className="shrink-0 font-display text-4xl tracking-tighter">Tasks</h1>
          <nav aria-label="Task views" className="order-last grid w-full grid-cols-3 gap-px border border-border bg-border sm:grid-cols-6 md:grid-cols-3 lg:grid-cols-6 xl:order-none xl:w-auto xl:border-y-0">
            {VIEWS.map((item) => {
               const active = view === item.id;
               return (
                 <button
                   key={item.id}
                   onClick={() => setView(item.id)}
                   aria-pressed={active}
                   className={cn(
                     "h-11 px-1 font-grotesk text-xs uppercase transition-colors cursor-pointer xl:h-20 xl:px-4",
                     active ? "bg-surface-raised text-primary" : "bg-background text-text-muted hover:text-text-primary hover:bg-surface"
                   )}
                 >
                   {item.label}
                 </button>
               );
            })}
          </nav>
        <Button onClick={() => setComposerOpen(!composerOpen)} variant="bone" className="h-10 rounded-none">
          <Plus className="h-4 w-4" />
          Capture Task
        </Button>
      </header>

      {/* Composer Row - Only visible when open */}
      {composerOpen && (
        <div className="border-b border-border bg-surface p-4 md:p-10">
          <form
            action={(form) => void add(form, today)}
            className="max-w-4xl space-y-6"
          >
            <div className="flex gap-4">
              <input
                id="task-title"
                name="title"
                aria-label="Task title"
                required
                autoFocus
                maxLength={200}
                placeholder="What needs to be done?"
                className="h-14 min-w-0 flex-1 bg-background border border-border-strong px-5 text-base text-text-primary placeholder:text-text-muted outline-none focus:border-primary"
              />
              <Button type="submit" size="lg" className="rounded-none">Add Task</Button>
            </div>
            <div className="flex flex-wrap gap-4">
               <select name="priority" aria-label="Priority" className="h-10 bg-background border border-border-strong px-4 font-grotesk text-text-secondary outline-none focus:border-primary">
                 <option value="low">Low Priority</option>
                 <option value="medium">Medium Priority</option>
                 <option value="high">High Priority</option>
                 <option value="urgent">Urgent</option>
               </select>
               <input type="date" name="dueDate" aria-label="Due date" className="h-10 bg-background border border-border-strong px-4 font-mono-num text-sm text-text-secondary outline-none focus:border-primary" />
               <select name="projectId" aria-label="Project" className="h-10 max-w-full bg-background border border-border-strong px-4 font-grotesk text-text-secondary outline-none focus:border-primary">
                  <option value="">No Project</option>
                  {data.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
               </select>
            </div>
          </form>
        </div>
      )}

      {/* Main Table-like Workspace */}
      <div className="flex-1 overflow-auto bg-background">
        {tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
            <p className="font-grotesk text-xs uppercase tracking-widest text-text-muted">
              No {view === "all" ? "" : `${view} `}tasks yet
            </p>
            {view === "archived" ? (
              <>
                <p className="text-sm text-text-secondary">Tasks you archive will appear here for you to restore.</p>
                <Button variant="outline" size="sm" className="rounded-none" onClick={() => setView("all")}>View all tasks</Button>
              </>
            ) : (
              <Button type="button" variant="outline" size="sm" className="rounded-none" onClick={() => setComposerOpen(true)}>
                <Plus className="mr-2 h-3.5 w-3.5" />
                Capture Task
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border border-b border-border">
            {tasks.map((task) => {
              const isDone = task.status === "done";
              const project = data.projects.find(p => p.id === task.projectId);
              return (
                <div key={task.id} className="group flex min-h-[4rem] items-center px-4 hover:bg-surface-raised/30 transition-colors md:px-10">
                  <button
                    aria-label={`${isDone ? "Reopen" : "Complete"} ${task.title}`}
                    onClick={() => void (isDone ? reopenTaskById(task.id) : completeTaskById(task.id))}
                    className={cn(
                      "h-5 w-5 shrink-0 rounded-full border transition-all flex items-center justify-center cursor-pointer",
                      isDone ? "bg-primary border-primary text-[#151515]" : "border-border-strong hover:border-primary"
                    )}
                  >
                    {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>

                  <div className="ml-3 flex-1 min-w-0 md:ml-6">
                    <div className="flex flex-col md:flex-row md:items-baseline md:gap-3">
                      <span className={cn(
                        "text-base transition-colors [overflow-wrap:anywhere]",
                        isDone ? "text-text-muted line-through" : "text-text-primary"
                      )}>
                        {task.title}
                      </span>
                      {project && (
                        <Link to={`/projects/${project.id}`} className="truncate font-grotesk text-[10px] text-text-muted hover:text-primary transition-colors">
                          / {project.name}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 lg:gap-10">
                    <div className="flex flex-col text-right lg:flex-row lg:items-center lg:gap-10">
                      <span className={cn(
                        "font-grotesk text-[11px] lg:w-20",
                        task.priority === "urgent" ? "text-danger" :
                        task.priority === "high" ? "text-warning" : "text-text-muted"
                      )}>
                        {task.priority}
                      </span>
                      <span className="font-mono-num text-xs text-text-muted w-24">
                        {task.dueDate || "—"}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${task.archivedAt ? "Restore" : "Archive"} ${task.title}`}
                      title={task.archivedAt ? "Restore task" : "Archive task"}
                      onClick={() => void (task.archivedAt ? restoreTask(task.id) : archiveTask(task.id))}
                    >
                      {task.archivedAt ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {error && (
        <footer className="flex h-10 items-center bg-danger px-4 text-xs font-grotesk text-primary md:px-10">
          Error: {error}
        </footer>
      )}
    </div>
  );
}
