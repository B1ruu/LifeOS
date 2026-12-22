import { useLiveQuery } from "dexie-react-hooks";
import { Archive, Check, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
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
import { filterTasks, type TaskView } from "@/domain/tasks/task-filters";
import { cn } from "@/lib/utils";

const VIEWS: { id: TaskView; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "overdue", label: "Overdue" },
  { id: "all", label: "All" },
  { id: "completed", label: "Completed" },
];

export function TasksPage() {
  const [view, setView] = useState<TaskView>("today");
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

  async function add(form: FormData) {
    try {
      const now = nowIsoUtc();
      const projectId = String(form.get("projectId") ?? "");
      await createTask({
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
      <header className="flex shrink-0 flex-col gap-4 border-b border-border bg-background px-4 py-4 md:h-20 md:flex-row md:items-center md:justify-between md:px-10 md:py-0">
        <div className="flex min-w-0 flex-col items-start gap-3 md:flex-row md:items-center md:gap-6">
          <h1 className="shrink-0 font-display text-4xl tracking-tighter">Tasks</h1>
          <nav aria-label="Task views" className="flex h-12 max-w-full items-center divide-x divide-border overflow-x-auto border-x border-border md:h-20">
            {VIEWS.map((item) => {
               const active = view === item.id;
               return (
                 <button
                   key={item.id}
                   onClick={() => setView(item.id)}
                   className={cn(
                     "h-12 shrink-0 px-4 font-grotesk text-xs uppercase transition-colors flex items-center cursor-pointer md:h-20 md:px-6 md:text-sm",
                     active ? "bg-surface-raised text-primary" : "text-text-muted hover:text-text-primary hover:bg-surface-raised/50"
                   )}
                 >
                   {item.label}
                 </button>
               );
            })}
          </nav>
        </div>
        <Button onClick={() => setComposerOpen(!composerOpen)} variant="bone" className="h-10 rounded-none">
          <Plus className="h-4 w-4" />
          Capture Task
        </Button>
      </header>

      {/* Composer Row - Only visible when open */}
      {composerOpen && (
        <div className="border-b border-border bg-surface p-4 md:p-10">
          <form
            action={(form) => void add(form)}
            className="max-w-4xl space-y-6"
          >
            <div className="flex gap-4">
              <input
                id="task-title"
                name="title"
                required
                autoFocus
                maxLength={200}
                placeholder="What needs to be done?"
                className="h-14 flex-1 bg-background border border-border-strong px-5 text-base text-text-primary placeholder:text-text-off outline-none focus:border-primary"
              />
              <Button type="submit" size="lg" className="rounded-none">Add Task</Button>
            </div>
            <div className="flex flex-wrap gap-4">
               <select name="priority" className="h-10 bg-background border border-border-strong px-4 font-grotesk text-text-secondary outline-none focus:border-primary">
                 <option value="low">Low Priority</option>
                 <option value="medium">Medium Priority</option>
                 <option value="high">High Priority</option>
                 <option value="urgent">Urgent</option>
               </select>
               <input type="date" name="dueDate" className="h-10 bg-background border border-border-strong px-4 font-mono-num text-sm text-text-secondary outline-none focus:border-primary" />
               <select name="projectId" className="h-10 bg-background border border-border-strong px-4 font-grotesk text-text-secondary outline-none focus:border-primary">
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
            <p className="max-w-md text-sm text-text-off">
              Capture a task with a due date or priority to populate this view.
            </p>
            <Button type="button" variant="outline" size="sm" className="rounded-none" onClick={() => setComposerOpen(true)}>
              <Plus className="mr-2 h-3.5 w-3.5" />
              Capture Task
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border border-b border-border">
            {tasks.map((task) => {
              const isDone = task.status === "done";
              const project = data.projects.find(p => p.id === task.projectId);
              return (
                <div key={task.id} className="group flex min-h-[4rem] items-center px-4 hover:bg-surface-raised/30 transition-colors md:px-10">
                  <button
                    onClick={() => void (isDone ? reopenTaskById(task.id) : completeTaskById(task.id))}
                    className={cn(
                      "h-5 w-5 shrink-0 rounded-full border transition-all flex items-center justify-center cursor-pointer",
                      isDone ? "bg-primary border-primary text-[#151515]" : "border-border-strong hover:border-primary"
                    )}
                  >
                    {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>

                  <div className="ml-6 flex-1 min-w-0">
                    <div className="flex items-baseline gap-3">
                      <span className={cn(
                        "text-base transition-colors",
                        isDone ? "text-text-off line-through" : "text-text-primary"
                      )}>
                        {task.title}
                      </span>
                      {project && (
                        <Link to={`/projects/${project.id}`} className="font-grotesk text-[10px] text-text-off hover:text-primary transition-colors">
                          / {project.name}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 md:gap-10">
                    <span className={cn(
                      "font-grotesk text-[11px] w-20 text-right",
                      task.priority === 'urgent' ? 'text-danger' :
                      task.priority === 'high' ? 'text-warning' : 'text-text-off'
                    )}>
                      {task.priority}
                    </span>
                    <span className="font-mono-num text-xs text-text-off w-24 text-right">
                      {task.dueDate || "—"}
                    </span>
                    <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
                       <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => void (task.archivedAt ? restoreTask(task.id) : archiveTask(task.id))}>
                         <Archive className="h-4 w-4" />
                       </Button>
                    </div>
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
