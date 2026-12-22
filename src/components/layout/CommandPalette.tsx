import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "@/db/database";
import { createHabit } from "@/db/queries/habits";
import { createProject } from "@/db/queries/projects";
import { createTask } from "@/db/queries/tasks";
import { createVaultNote } from "@/db/queries/vault";
import { formatMinor } from "@/domain/finance/money";
import type { Transaction } from "@/domain/finance/schemas";
import type { Habit, Project, Task } from "@/domain/schemas";
import { createId, nowIsoUtc } from "@/domain/shared/ids";
import type { VaultBookmark, VaultNote } from "@/domain/vault/schemas";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}
interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  badge: "Project" | "Task" | "Habit" | "Transaction" | "Note" | "Bookmark" | "";
  to: string;
}
type CreateKind = "task" | "project" | "habit" | "note";

const navigation = [
  { label: "Overview", to: "/overview" },
  { label: "Tasks", to: "/tasks" },
  { label: "Projects", to: "/projects" },
  { label: "Habits", to: "/habits" },
  { label: "Finance", to: "/finance" },
  { label: "Vault", to: "/vault" },
  { label: "Analytics", to: "/analytics" },
  { label: "Settings", to: "/settings" },
];

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [createKind, setCreateKind] = useState<CreateKind | null>(null);
  const [error, setError] = useState("");

  const data = useLiveQuery(async () => {
    if (!open) {
      return {
        currency: "USD",
        projects: [] as Project[],
        tasks: [] as Task[],
        habits: [] as Habit[],
        transactions: [] as Transaction[],
        notes: [] as VaultNote[],
        bookmarks: [] as VaultBookmark[],
      };
    }
    const [settings, projects, tasks, habits, transactions, notes, bookmarks] =
      await Promise.all([
        db.settings.get("local"),
        db.projects.toArray(),
        db.tasks.toArray(),
        db.habits.toArray(),
        db.transactions.toArray(),
        db.notes.toArray(),
        db.bookmarks.toArray(),
      ]);
    return {
      currency: settings?.currency ?? "USD",
      projects: projects.filter((item) => !item.archivedAt),
      tasks: tasks.filter((item) => !item.archivedAt),
      habits: habits.filter((item) => !item.archivedAt),
      transactions: transactions.filter((item) => !item.archivedAt),
      notes: notes.filter((item) => !item.archivedAt),
      bookmarks: bookmarks.filter((item) => !item.archivedAt),
    };
  }, [open]);

  const results = useMemo<SearchResult[]>(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term || !data) return [];
    return [
      ...data.projects
        .filter((item) => `${item.name} ${item.description ?? ""}`.toLocaleLowerCase().includes(term))
        .map((item) => ({
          id: item.id,
          title: item.name,
          subtitle: item.description || "Project",
          badge: "Project" as const,
          to: `/projects/${item.id}`,
        })),
      ...data.tasks
        .filter((item) => `${item.title} ${item.tags.join(" ")}`.toLocaleLowerCase().includes(term))
        .map((item) => ({
          id: item.id,
          title: item.title,
          subtitle: item.tags.join(", ") || "Task",
          badge: "Task" as const,
          to: "/tasks?view=all",
        })),
      ...data.habits
        .filter((item) => `${item.name} ${item.description ?? ""}`.toLocaleLowerCase().includes(term))
        .map((item) => ({
          id: item.id,
          title: item.name,
          subtitle: item.description || "Habit",
          badge: "Habit" as const,
          to: "/habits",
        })),
      ...data.transactions
        .filter((item) =>
          `${item.description ?? ""} ${item.type} ${item.date}`.toLocaleLowerCase().includes(term),
        )
        .map((item) => ({
          id: item.id,
          title: item.description || (item.type === "income" ? "Income" : "Expense"),
          subtitle: `${item.date} · ${item.type === "income" ? "+" : "-"}${formatMinor(item.amountMinor, data.currency)}`,
          badge: "Transaction" as const,
          to: "/finance",
        })),
      ...data.notes
        .filter((item) =>
          `${item.title} ${item.content} ${item.tags.join(" ")}`.toLocaleLowerCase().includes(term),
        )
        .map((item) => ({
          id: item.id,
          title: item.title,
          subtitle: item.tags.join(", ") || "Vault note",
          badge: "Note" as const,
          to: "/vault",
        })),
      ...data.bookmarks
        .filter((item) =>
          `${item.title} ${item.url} ${item.description ?? ""} ${item.tags.join(" ")}`
            .toLocaleLowerCase()
            .includes(term),
        )
        .map((item) => ({
          id: item.id,
          title: item.title,
          subtitle: item.url,
          badge: "Bookmark" as const,
          to: "/vault",
        })),
    ].slice(0, 30);
  }, [data, query]);

  const commands: SearchResult[] = query.trim()
    ? [
        ...navigation
          .filter((item) => item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
          .map((item) => ({
            id: item.to,
            title: item.label,
            subtitle: "Jump to view",
            badge: "" as const,
            to: item.to,
          })),
        ...results,
      ]
    : navigation.map((item) => ({
        id: item.to,
        title: item.label,
        subtitle: "Jump to view",
        badge: "" as const,
        to: item.to,
      }));

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inputRef.current?.focus();
    return () => previousFocus?.focus();
  }, [open]);

  useEffect(() => {
    setSelected(0);
  }, [query, createKind]);

  if (!open) return null;

  function close() {
    setQuery("");
    setCreateKind(null);
    setError("");
    onClose();
  }

  function activate(result: SearchResult) {
    navigate(result.to);
    close();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (createKind && event.key === "Enter") return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (commands.length) {
        setSelected((current) => (current + (event.key === "ArrowDown" ? 1 : -1) + commands.length) % commands.length);
      }
      return;
    }
    if (event.key === "Enter" && commands[selected]) {
      event.preventDefault();
      activate(commands[selected]);
      return;
    }
    if (event.key === "Tab" && dialogRef.current) {
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable.item(0);
      const last = focusable.item(focusable.length - 1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!createKind) return;
    setError("");
    const form = new FormData(event.currentTarget);
    const now = nowIsoUtc();
    const name = String(form.get("title") ?? "");
    try {
      if (createKind === "project") {
        const record = await createProject({
          id: createId(),
          name,
          description: String(form.get("description") ?? ""),
          status: "active",
          priority: "medium",
          createdAt: now,
          updatedAt: now,
        });
        navigate(`/projects/${record.id}`);
      } else if (createKind === "task") {
        await createTask({
          id: createId(),
          title: name,
          status: "todo",
          priority: "medium",
          position: Date.now(),
          tags: [],
          createdAt: now,
          updatedAt: now,
        });
        navigate("/tasks?view=all");
      } else if (createKind === "note") {
        await createVaultNote({
          id: createId(),
          title: name,
          content: String(form.get("description") ?? ""),
          tags: [],
          pinned: false,
          createdAt: now,
          updatedAt: now,
        });
        navigate("/vault");
      } else {
        await createHabit({
          id: createId(),
          name,
          schedule: { type: "daily" },
          createdAt: now,
          updatedAt: now,
        });
        navigate("/habits");
      }
      close();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save this item. Check the values and local storage, then try again.",
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-3 pt-[10vh] backdrop-blur-sm sm:p-6 sm:pt-[14vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="palette-title"
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl overflow-hidden border border-border-strong bg-surface shadow-[0_24px_80px_-16px_rgba(0,0,0,0.85)]"
      >
        <h2 id="palette-title" className="sr-only">
          Command Palette
        </h2>

        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-primary" />
          <label htmlFor="palette-search" className="sr-only">
            Search LifeOS or choose a command
          </label>
          <input
            ref={inputRef}
            id="palette-search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCreateKind(null);
            }}
            placeholder="Search projects, tasks, habits, finance, vault…"
            className="h-8 w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none"
          />
          <kbd className="font-mono-num hidden border border-border bg-surface-raised px-1.5 py-0.5 text-[10px] text-text-muted sm:inline-block">
            ESC
          </kbd>
        </div>

        {createKind ? (
          <form onSubmit={(event) => void submitCreate(event)} className="space-y-3 p-4">
            <p className="font-grotesk text-[11px] uppercase tracking-[0.12em] text-primary">
              New {createKind}
            </p>
            <label htmlFor="palette-create-title" className="sr-only">
              {createKind === "task"
                ? "Task title"
                : createKind === "project"
                  ? "Project name"
                  : createKind === "note"
                    ? "Note title"
                    : "Habit name"}
            </label>
            <input
              id="palette-create-title"
              name="title"
              required
              maxLength={createKind === "task" || createKind === "note" ? 200 : 120}
              autoFocus
              placeholder={
                createKind === "task"
                  ? "What needs to be done?"
                  : createKind === "project"
                    ? "Project name"
                    : createKind === "note"
                      ? "Note title"
                      : "Habit name (e.g., 20 min reading)"
              }
              className="h-10 w-full border border-border-strong bg-background px-3 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:border-primary"
            />
            {(createKind === "project" || createKind === "note") && (
              <input
                name="description"
                maxLength={2000}
                placeholder={
                  createKind === "project"
                    ? "Short description (optional)"
                    : "Quick note content (optional)"
                }
                aria-label={createKind === "project" ? "Project description" : "Note content"}
                className="h-10 w-full border border-border-strong bg-background px-3 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:border-primary"
              />
            )}
            {error && (
              <p role="alert" className="text-xs text-danger">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCreateKind(null)}
                className="border border-border-strong bg-surface-raised px-3 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                className="bg-primary px-3.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-primary-hover cursor-pointer"
              >
                Save {createKind}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div
              className="max-h-[48vh] overflow-y-auto p-2"
              role="listbox"
              aria-label={query.trim() ? "Search results" : "Navigation commands"}
            >
              {commands.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-text-muted">
                  No matching items in local storage.
                </p>
              ) : (
                commands.map((item, index) => (
                  <button
                    key={`${item.badge}-${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === selected}
                    onMouseEnter={() => setSelected(index)}
                    onClick={() => activate(item)}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      index === selected
                        ? "bg-surface-raised text-text-primary"
                        : "text-text-secondary hover:bg-surface-raised/60"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{item.title}</span>
                      <span className="block truncate text-xs text-text-muted">{item.subtitle}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {item.badge && (
                        <span className="border border-border bg-background px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-text-secondary">
                          {item.badge}
                        </span>
                      )}
                      {index === selected && <ArrowRight className="h-3.5 w-3.5 text-primary" />}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border bg-background/40 px-3 py-2.5">
              {(["task", "project", "habit", "note"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => {
                    setCreateKind(kind);
                    setError("");
                  }}
                  className="inline-flex items-center gap-1.5 border border-border-strong bg-surface-raised px-2.5 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:border-primary/50 hover:text-text-primary focus-visible:outline-none focus-visible:border-primary cursor-pointer"
                >
                  <Plus className="h-3 w-3 text-primary" />
                  New {kind}
                </button>
              ))}
              <span className="font-mono-num ml-auto hidden text-[10px] text-text-muted sm:inline">
                ↑↓ navigate · ↵ select
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
