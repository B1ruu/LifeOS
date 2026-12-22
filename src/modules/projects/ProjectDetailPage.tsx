import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, Check, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { db } from "@/db/database";
import { completeTaskById, createTask, reopenTaskById } from "@/db/queries/tasks";
import { addMinorUnits, formatMinor } from "@/domain/finance/money";
import { calculateProjectProgress } from "@/domain/projects/project-progress";
import { createId, nowIsoUtc } from "@/domain/shared/ids";
import { cn } from "@/lib/utils";

export function ProjectDetailPage() {
  const { projectId = "" } = useParams();
  const [error, setError] = useState("");

  const data = useLiveQuery(
    async () => {
      const [settings, project, tasks, transactions, notes, bookmarks] =
        await Promise.all([
          db.settings.get("local"),
          db.projects.get(projectId),
          db.tasks.where("projectId").equals(projectId).toArray(),
          db.transactions.where("projectId").equals(projectId).toArray(),
          db.notes.where("projectId").equals(projectId).toArray(),
          db.bookmarks.where("projectId").equals(projectId).toArray(),
        ]);
      return { settings, project, tasks, transactions, notes, bookmarks };
    },
    [projectId],
  );

  async function add(form: FormData) {
    try {
      const now = nowIsoUtc();
      await createTask({
        id: createId(),
        projectId,
        title: String(form.get("title")),
        status: "todo",
        priority: "medium",
        position: Date.now(),
        tags: [],
        createdAt: now,
        updatedAt: now,
      });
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
          Loading project…
        </div>
      </div>
    );
  }

  if (!data.project) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-background">
        <h1 className="font-grotesk text-text-off uppercase tracking-widest mb-6">Error: Entity Not Found</h1>
        <Button asChild variant="outline" size="sm" className="rounded-none">
          <Link to="/projects">Return to Portfolios</Link>
        </Button>
      </div>
    );
  }

  const currency = data.settings?.currency ?? "USD";
  const progress = calculateProjectProgress(data.tasks);
  const visible = data.tasks
    .filter((task) => !task.archivedAt)
    .sort((a, b) => a.position - b.position);
  const linkedTx = data.transactions.filter((tx) => !tx.archivedAt);
  const linkedIncome = addMinorUnits(
    ...linkedTx.filter((tx) => tx.type === "income").map((tx) => tx.amountMinor),
  );
  const linkedExpense = addMinorUnits(
    ...linkedTx.filter((tx) => tx.type === "expense").map((tx) => tx.amountMinor),
  );
  const linkedNet = addMinorUnits(linkedIncome, -linkedExpense);
  const linkedNotes = data.notes.filter((note) => !note.archivedAt);
  const linkedBookmarks = data.bookmarks.filter((bm) => !bm.archivedAt);

  return (
    <div className="flex flex-col min-h-screen bg-background pb-20 md:pb-0">
      {/* Detail Header - Ruled */}
      <header className="flex flex-col gap-4 md:flex-row md:h-24 md:items-center justify-between border-b border-border px-6 py-6 md:px-10 bg-background shrink-0">
        <div className="flex items-center gap-6">
          <Link
            to="/projects"
            className="flex items-center justify-center h-10 w-10 border border-border hover:bg-surface-raised transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-text-off" />
          </Link>
          <div className="space-y-1">
             <h1 className="font-display text-4xl tracking-tighter">{data.project.name}</h1>
             <div className="flex items-center gap-3">
                <span className="font-grotesk text-[10px] text-accent uppercase tracking-widest">{data.project.status.replace('_', ' ')}</span>
                <span className="h-1 w-1 rounded-full bg-border-strong" />
                <span className="font-grotesk text-[10px] text-text-off uppercase tracking-widest">{data.project.priority} priority</span>
             </div>
          </div>
        </div>

        <div className="w-64 space-y-2">
           <div className="flex justify-between text-[10px] font-mono-num text-text-off uppercase tracking-tighter">
              <span>{progress.label}</span>
              <span>{progress.percent ?? 0}%</span>
           </div>
           <div className="h-[2px] bg-border-strong w-full relative">
              <div className="absolute top-0 left-0 h-full bg-primary" style={{ width: `${progress.percent ?? 0}%` }} />
           </div>
        </div>
      </header>

      {/* Description Area - Ruled block */}
      {data.project.description && (
        <section className="border-b border-border px-6 py-8 md:px-10 bg-surface/30">
           <p className="max-w-3xl text-sm text-text-secondary leading-relaxed">{data.project.description}</p>
        </section>
      )}

      {/* Cross-Module Summary */}
      <section className="grid grid-cols-2 border-b border-border md:grid-cols-4">
        <Link to={`/finance?project=${projectId}`} className="flex flex-col gap-1 border-r border-b border-border p-6 hover:bg-surface-raised/40 transition-colors md:border-b-0">
          <span className="font-grotesk text-[10px] text-text-muted">Project Net Cash Flow</span>
          <span className={cn("font-mono-num text-xl", linkedNet >= 0 ? "text-primary" : "text-danger")}>
            {formatMinor(linkedNet, currency)}
          </span>
        </Link>
        <Link to={`/finance?project=${projectId}`} className="flex flex-col gap-1 border-b border-border p-6 hover:bg-surface-raised/40 transition-colors md:border-r md:border-b-0">
          <span className="font-grotesk text-[10px] text-text-muted">Transactions</span>
          <span className="font-mono-num text-xl text-text-secondary">{linkedTx.length}</span>
        </Link>
        <Link to={`/vault?project=${projectId}`} className="flex flex-col gap-1 border-r border-border p-6 hover:bg-surface-raised/40 transition-colors">
          <span className="font-grotesk text-[10px] text-text-muted">Linked Notes</span>
          <span className="font-mono-num text-xl text-text-secondary">{linkedNotes.length}</span>
        </Link>
        <Link to={`/vault?project=${projectId}`} className="flex flex-col gap-1 p-6 hover:bg-surface-raised/40 transition-colors">
          <span className="font-grotesk text-[10px] text-text-muted">Linked Bookmarks</span>
          <span className="font-mono-num text-xl text-text-secondary">{linkedBookmarks.length}</span>
        </Link>
      </section>

      {/* Task List - Table like */}
      <div className="flex-1 bg-background">
         <div className="flex items-center justify-between h-14 px-6 md:px-10 border-b border-border bg-surface/20">
            <h2 className="font-grotesk text-[11px] text-text-muted uppercase tracking-widest">Scoped Execution Items</h2>
            <Link to={`/analytics?project=${projectId}`} className="font-grotesk text-[10px] text-accent hover:text-primary transition-colors">
              View Analytics
            </Link>
         </div>

         <div className="p-6 md:p-10 border-b border-border bg-surface/10">
            <form action={(form) => void add(form)} className="flex gap-4">
              <input
                id="new-task"
                name="title"
                required
                maxLength={200}
                placeholder="Queue item for this project…"
                className="h-12 flex-1 bg-background border border-border-strong px-4 text-sm text-text-primary outline-none focus:border-primary"
              />
              <Button type="submit" variant="bone" className="rounded-none px-6">
                <Plus className="h-4 w-4 mr-2" />
                Add to Scope
              </Button>
            </form>
         </div>

         {visible.length === 0 ? (
           <div className="p-20 text-center font-grotesk text-text-off tracking-widest uppercase">Scope empty</div>
         ) : (
           <div className="divide-y divide-border border-b border-border">
              {visible.map((task) => {
                const isDone = task.status === "done";
                return (
                  <div key={task.id} className="group flex items-center h-16 px-6 md:px-10 hover:bg-surface-raised/30 transition-colors">
                    <button
                      onClick={() => void (isDone ? reopenTaskById(task.id) : completeTaskById(task.id))}
                      className={cn(
                        "h-5 w-5 shrink-0 rounded-full border transition-all flex items-center justify-center cursor-pointer",
                        isDone ? "bg-primary border-primary text-[#151515]" : "border-border-strong hover:border-primary"
                      )}
                    >
                      {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                    </button>
                    <span className={cn(
                      "ml-6 flex-1 text-sm truncate",
                      isDone ? "text-text-off line-through" : "text-text-primary"
                    )}>
                      {task.title}
                    </span>
                    <span className="font-mono-num text-[10px] text-text-off uppercase tracking-widest">{task.priority}</span>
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
