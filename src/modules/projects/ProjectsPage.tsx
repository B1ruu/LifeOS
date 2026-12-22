import { useLiveQuery } from "dexie-react-hooks";
import { Archive, ArrowUpRight, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { db } from "@/db/database";
import {
  archiveProject,
  createProject,
  restoreProject,
  updateProject,
} from "@/db/queries/projects";
import { calculateProjectProgress } from "@/domain/projects/project-progress";
import type { Priority, Project, ProjectStatus } from "@/domain/schemas";
import { createId, nowIsoUtc } from "@/domain/shared/ids";

export function ProjectsPage() {
  const [showArchived, setShowArchived] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [error, setError] = useState("");

  const projects = useLiveQuery(
    async () =>
      (await db.projects.toArray())
        .filter((p) => showArchived || !p.archivedAt)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [showArchived],
  );
  const tasks = useLiveQuery(() => db.tasks.toArray());

  async function submit(form: FormData) {
    try {
      const now = nowIsoUtc();
      await createProject({
        id: createId(),
        name: String(form.get("name")),
        description: String(form.get("description") ?? ""),
        status: "active",
        priority: (String(form.get("priority") ?? "medium") as Priority) || "medium",
        createdAt: now,
        updatedAt: now,
      });
      setError("");
      setComposerOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create project");
    }
  }

  async function changeStatus(project: Project, status: ProjectStatus) {
    try {
      await updateProject(project.id, { status });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Update failed");
    }
  }

  if (!projects) return null;

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Workspace Header - ruled */}
      <header className="flex shrink-0 flex-col items-start gap-3 border-b border-border bg-background px-4 py-4 md:h-20 md:flex-row md:items-center md:justify-between md:px-10 md:py-0">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-x-6 gap-y-2 md:w-auto">
          <h1 className="shrink-0 font-display text-4xl tracking-tighter">Projects</h1>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
            className="font-grotesk text-text-off hover:text-text-primary"
          >
            {showArchived ? "Hide Archived" : "Show Archived"}
          </Button>
        </div>
        <Button onClick={() => setComposerOpen(!composerOpen)} variant="bone" className="h-10 shrink-0 rounded-none">
          <Plus className="h-4 w-4" />
          Initiate Project
        </Button>
      </header>

      {/* Composer Area - Inset Box */}
      {composerOpen && (
        <div className="border-b border-border bg-surface p-4 md:p-10">
           <form action={(data) => void submit(data)} className="max-w-4xl space-y-4">
              <input name="name" required autoFocus placeholder="Project identifier" className="h-12 w-full bg-background border border-border-strong px-4 text-base text-text-primary outline-none focus:border-primary" />
              <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
                <input name="description" placeholder="Intent / Objectives" className="h-12 flex-1 bg-background border border-border-strong px-4 text-sm text-text-primary outline-none focus:border-primary" />
                <select name="priority" className="h-12 bg-background border border-border-strong px-4 font-grotesk text-text-secondary outline-none focus:border-primary">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
                <Button type="submit" size="lg" className="rounded-none">Create</Button>
              </div>
           </form>
        </div>
      )}

      {/* Projects Grid - Retool Rule Grid */}
      <div className="flex-1">
        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
            <p className="font-grotesk text-xs uppercase tracking-widest text-text-muted">No projects yet</p>
            <p className="max-w-md text-sm text-text-off">
              Group related tasks, transactions, notes, and bookmarks under one project to track progress and cash flow together.
            </p>
            <Button type="button" variant="outline" size="sm" className="rounded-none" onClick={() => setComposerOpen(true)}>
              <Plus className="mr-2 h-3.5 w-3.5" />
              Create Project
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-b border-border">
            {projects.map((project) => {
              const projectTasks = (tasks ?? []).filter((t) => t.projectId === project.id);
              const progress = calculateProjectProgress(projectTasks);
              return (
                <div key={project.id} className="border-r border-b border-border p-8 group hover:bg-surface-raised transition-colors flex flex-col">
                  <div className="flex justify-between items-start mb-6">
                    <div className="space-y-1 min-w-0">
                      <Link to={`/projects/${project.id}`} className="font-display text-2xl hover:text-primary transition-colors flex items-center gap-2 truncate">
                        {project.name}
                        <ArrowUpRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </Link>
                      <p className="text-xs text-text-off line-clamp-2">{project.description || "No description provided."}</p>
                    </div>
                    <span className="font-grotesk text-[10px] text-accent border border-accent/30 px-2 py-0.5">{project.priority}</span>
                  </div>

                  <div className="mt-auto space-y-6">
                    <div>
                       <div className="flex justify-between text-[10px] font-mono-num text-text-off mb-2 uppercase tracking-tighter">
                         <span>{progress.label}</span>
                         <span>{progress.percent ?? 0}%</span>
                       </div>
                       <div className="h-[2px] bg-border-strong w-full relative">
                         <div className="absolute top-0 left-0 h-full bg-primary" style={{ width: `${progress.percent ?? 0}%` }} />
                       </div>
                    </div>

                    <div className="flex items-center justify-between">
                       <select
                         value={project.status}
                         onChange={(e) => void changeStatus(project, e.target.value as ProjectStatus)}
                         className="bg-transparent font-grotesk text-[11px] text-text-secondary outline-none cursor-pointer"
                       >
                         <option value="planned">Planned</option>
                         <option value="active">Active</option>
                         <option value="on_hold">On Hold</option>
                         <option value="completed">Completed</option>
                       </select>

                       <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                         <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={project.archivedAt ? "Restore project" : "Archive project"} onClick={() => void (project.archivedAt ? restoreProject(project.id) : archiveProject(project.id))}>
                           {project.archivedAt ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                         </Button>
                       </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {error && <div className="fixed bottom-0 right-0 bg-danger text-primary p-4 font-grotesk text-xs">{error}</div>}
    </div>
  );
}
