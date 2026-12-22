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

  if (!data) return null;

  const today = formatDateOnlyInTimezone(new Date(), data.timeZone);
  const tasks = filterTasks(data.tasks, { view, today, timeZone: data.timeZone });

  return (
    <div className="flex flex-col min-h-screen">
      {/* Header Area - Hairline Ruled */}
      <header className="flex h-20 items-center justify-between border-b border-border px-10 bg-background shrink-0">
        <div className="flex items-center gap-6">
          <h1 className="font-display text-4xl tracking-tighter">Tasks</h1>
          <nav className="flex items-center h-20 divide-x divide-border border-x border-border">
            {VIEWS.map((item) => {
               const active = view === item.id;
               return (
                 <button
                   key={item.id}
                   onClick={() => setView(item.id)}
                   className={cn(
                     "h-20 px-6 font-grotesk transition-colors flex items-center cursor-pointer",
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
        <div className="border-b border-border bg-surface p-10">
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
      <main className="flex-1 overflow-auto bg-background">
        {tasks.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-text-off font-grotesk uppercase tracking-widest">
            System state: Clear
          </div>
        ) : (
          <div className="divide-y divide-border border-b border-border">
            {tasks.map((task) => {
              const isDone = task.status === "done";
              const project = data.projects.find(p => p.id === task.projectId);
              return (
                <div key={task.id} className="group flex items-center min-h-[4rem] px-10 hover:bg-surface-raised/30 transition-colors">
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

                  <div className="flex items-center gap-10">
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
      </main>

      {error && (
        <footer className="h-10 bg-danger text-primary flex items-center px-10 text-xs font-grotesk">
          Error: {error}
        </footer>
      )}
    </div>
  );
}

import { cn } from "@/lib/utils";
