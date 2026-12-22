import { useLiveQuery } from "dexie-react-hooks";
import {
  Archive,
  Bookmark,
  ExternalLink,
  FileText,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useMemo, useState, useEffect, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { db } from "@/db/database";
import {
  archiveVaultBookmark,
  archiveVaultNote,
  createVaultBookmark,
  createVaultNote,
  deleteVaultBookmark,
  deleteVaultNote,
  restoreVaultBookmark,
  restoreVaultNote,
  toggleVaultNotePin,
  updateVaultBookmark,
  updateVaultNote,
} from "@/db/queries/vault";
import { createId, nowIsoUtc } from "@/domain/shared/ids";
import { cn } from "@/lib/utils";

type VaultTab = "notes" | "bookmarks";

function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const tag = part.trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }
  return result;
}

export function VaultPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<VaultTab>("notes");
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState(() => searchParams.get("project") ?? "");
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (projectFilter) {
      setSearchParams({ project: projectFilter });
    } else {
      setSearchParams({});
    }
  }, [projectFilter, setSearchParams]);

  // Note form state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTags, setNoteTags] = useState("");
  const [noteProjectId, setNoteProjectId] = useState("");
  const [notePinned, setNotePinned] = useState(false);

  // Bookmark form state
  const [editingBookmarkId, setEditingBookmarkId] = useState<string | null>(null);
  const [bmTitle, setBmTitle] = useState("");
  const [bmUrl, setBmUrl] = useState("");
  const [bmDescription, setBmDescription] = useState("");
  const [bmTags, setBmTags] = useState("");
  const [bmProjectId, setBmProjectId] = useState("");

  const data = useLiveQuery(async () => {
    const [notes, bookmarks, projects] = await Promise.all([
      db.notes.toArray(),
      db.bookmarks.toArray(),
      db.projects.toArray(),
    ]);
    return {
      notes,
      bookmarks,
      projects: projects.filter((project) => !project.archivedAt),
    };
  });

  const projectNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const project of data?.projects ?? []) {
      map.set(project.id, project.name);
    }
    return map;
  }, [data?.projects]);

  const query = search.trim().toLocaleLowerCase();

  const visibleNotes = useMemo(
    () =>
      (data?.notes ?? [])
        .filter((note) => {
          if (!showArchived && note.archivedAt) return false;
          if (projectFilter && note.projectId !== projectFilter) return false;
          if (!query) return true;
          return (
            note.title.toLocaleLowerCase().includes(query) ||
            note.content.toLocaleLowerCase().includes(query) ||
            note.tags.some((tag) => tag.toLocaleLowerCase().includes(query))
          );
        })
        .sort(
          (a, b) =>
            Number(b.pinned) - Number(a.pinned) ||
            b.updatedAt.localeCompare(a.updatedAt),
        ),
    [data?.notes, showArchived, projectFilter, query],
  );

  const visibleBookmarks = useMemo(
    () =>
      (data?.bookmarks ?? [])
        .filter((bm) => {
          if (!showArchived && bm.archivedAt) return false;
          if (projectFilter && bm.projectId !== projectFilter) return false;
          if (!query) return true;
          return (
            bm.title.toLocaleLowerCase().includes(query) ||
            bm.url.toLocaleLowerCase().includes(query) ||
            (bm.description ?? "").toLocaleLowerCase().includes(query) ||
            bm.tags.some((tag) => tag.toLocaleLowerCase().includes(query))
          );
        })
        .sort((a, b) => a.title.localeCompare(b.title)),
    [data?.bookmarks, showArchived, projectFilter, query],
  );

  function resetNoteForm() {
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteContent("");
    setNoteTags("");
    setNoteProjectId("");
    setNotePinned(false);
  }

  function resetBookmarkForm() {
    setEditingBookmarkId(null);
    setBmTitle("");
    setBmUrl("");
    setBmDescription("");
    setBmTags("");
    setBmProjectId("");
  }

  async function handleSaveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const tags = parseTags(noteTags);
      if (editingNoteId) {
        await updateVaultNote(editingNoteId, {
          title: noteTitle.trim(),
          content: noteContent,
          tags,
          pinned: notePinned,
          projectId: noteProjectId || undefined,
        });
        setNotice("Note updated.");
      } else {
        const now = nowIsoUtc();
        await createVaultNote({
          id: createId(),
          title: noteTitle.trim(),
          content: noteContent,
          tags,
          pinned: notePinned,
          ...(noteProjectId ? { projectId: noteProjectId } : {}),
          createdAt: now,
          updatedAt: now,
        });
        setNotice("Note saved.");
      }
      resetNoteForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save note.");
    }
  }

  async function handleSaveBookmark(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const tags = parseTags(bmTags);
      if (editingBookmarkId) {
        await updateVaultBookmark(editingBookmarkId, {
          title: bmTitle.trim(),
          url: bmUrl.trim(),
          description: bmDescription.trim() || undefined,
          tags,
          projectId: bmProjectId || undefined,
        });
        setNotice("Bookmark updated.");
      } else {
        const now = nowIsoUtc();
        await createVaultBookmark({
          id: createId(),
          title: bmTitle.trim(),
          url: bmUrl.trim(),
          ...(bmDescription.trim() ? { description: bmDescription.trim() } : {}),
          tags,
          ...(bmProjectId ? { projectId: bmProjectId } : {}),
          createdAt: now,
          updatedAt: now,
        });
        setNotice("Bookmark saved.");
      }
      resetBookmarkForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save bookmark.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background pb-20 md:pb-0">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-border px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
        <div className="space-y-1">
          <p className="font-grotesk text-[11px] tracking-[0.2em] text-accent">
            Knowledge &amp; Links
          </p>
          <h1 className="font-display text-4xl tracking-tighter text-primary md:text-5xl">
            Vault
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text-muted" />
            <input
              type="search"
              placeholder="Search title, tag, content…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 w-56 border border-border-strong bg-surface pl-9 pr-3 text-xs text-text-primary outline-none focus:border-primary"
            />
          </div>
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            className="h-10 border border-border-strong bg-surface px-3 text-xs text-text-primary outline-none focus:border-primary"
          >
            <option value="">All Projects</option>
            {(data?.projects ?? []).map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className={cn(
              "h-10 border px-3 font-grotesk text-[11px] transition-colors cursor-pointer",
              showArchived
                ? "border-primary bg-primary/10 text-primary"
                : "border-border-strong text-text-muted hover:text-text-primary",
            )}
          >
            {showArchived ? "Hide Archived" : "Show Archived"}
          </button>
        </div>
      </header>

      {/* Tabs */}
      <nav
        aria-label="Vault sections"
        className="flex border-b border-border bg-surface/40"
      >
        <button
          type="button"
          onClick={() => setActiveTab("notes")}
          className={cn(
            "flex h-12 items-center gap-2 border-r border-border px-6 font-grotesk text-[11px] cursor-pointer",
            activeTab === "notes"
              ? "bg-surface-raised text-primary"
              : "text-text-muted hover:bg-surface-raised/50 hover:text-text-primary",
          )}
        >
          <FileText className="h-3.5 w-3.5" />
          Notes ({visibleNotes.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("bookmarks")}
          className={cn(
            "flex h-12 items-center gap-2 border-r border-border px-6 font-grotesk text-[11px] cursor-pointer",
            activeTab === "bookmarks"
              ? "bg-surface-raised text-primary"
              : "text-text-muted hover:bg-surface-raised/50 hover:text-text-primary",
          )}
        >
          <Bookmark className="h-3.5 w-3.5" />
          Bookmarks ({visibleBookmarks.length})
        </button>
      </nav>

      {(error || notice) && (
        <div
          role={error ? "alert" : "status"}
          className={cn(
            "border-b border-border px-6 py-3 text-xs md:px-10",
            error ? "bg-danger/10 text-danger" : "bg-success/10 text-success",
          )}
        >
          {error || notice}
        </div>
      )}

      <main className="flex-1">
        {activeTab === "notes" ? (
          <div>
            <form
              onSubmit={(event) => void handleSaveNote(event)}
              className="space-y-3 border-b border-border bg-surface/20 p-6 md:px-10"
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <input
                  type="text"
                  required
                  maxLength={200}
                  placeholder="Note title"
                  value={noteTitle}
                  onChange={(event) => setNoteTitle(event.target.value)}
                  className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-5"
                />
                <input
                  type="text"
                  placeholder="Tags (comma-separated)"
                  value={noteTags}
                  onChange={(event) => setNoteTags(event.target.value)}
                  className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-3"
                />
                <select
                  value={noteProjectId}
                  onChange={(event) => setNoteProjectId(event.target.value)}
                  className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none md:col-span-2"
                >
                  <option value="">No Project</option>
                  {(data?.projects ?? []).map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setNotePinned((prev) => !prev)}
                  className={cn(
                    "flex h-11 items-center justify-center gap-2 border px-3 font-grotesk text-[11px] cursor-pointer md:col-span-2",
                    notePinned
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border-strong text-text-muted hover:text-text-primary",
                  )}
                >
                  <Pin className="h-3.5 w-3.5" />
                  {notePinned ? "Pinned" : "Pin"}
                </button>
              </div>
              <textarea
                rows={4}
                placeholder="Write plain text or Markdown notes…"
                value={noteContent}
                onChange={(event) => setNoteContent(event.target.value)}
                className="w-full border border-border-strong bg-background p-3 text-sm text-text-primary outline-none focus:border-primary"
              />
              <div className="flex gap-2">
                <Button type="submit" variant="bone" className="rounded-none">
                  <Plus className="mr-2 h-4 w-4" />
                  {editingNoteId ? "Update Note" : "Save Note"}
                </Button>
                {editingNoteId && (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-none border-border-strong"
                    onClick={resetNoteForm}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>

            {visibleNotes.length === 0 ? (
              <div className="p-16 text-center font-grotesk text-text-off">
                No notes match your filter
              </div>
            ) : (
              <div className="divide-y divide-border border-b border-border">
                {visibleNotes.map((note) => (
                  <article
                    key={note.id}
                    className={cn(
                      "space-y-2 px-6 py-5 transition-colors hover:bg-surface-raised/20 md:px-10",
                      note.archivedAt && "opacity-50",
                    )}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          {note.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-accent" />}
                          <h2 className="truncate text-base text-primary">{note.title}</h2>
                        </div>
                        <div className="flex flex-wrap gap-2 font-grotesk text-[10px] text-text-muted">
                          {note.projectId && (
                            <span className="text-accent">
                              {projectNameById.get(note.projectId) ?? "Project"}
                            </span>
                          )}
                          {note.tags.map((tag) => (
                            <span key={tag} className="border border-border px-1.5 py-0.5">
                              #{tag}
                            </span>
                          ))}
                          {note.archivedAt && <span className="text-warning">Archived</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 rounded-none font-grotesk text-[10px] text-text-muted hover:text-text-primary"
                          onClick={() => {
                            setEditingNoteId(note.id);
                            setNoteTitle(note.title);
                            setNoteContent(note.content);
                            setNoteTags(note.tags.join(", "));
                            setNoteProjectId(note.projectId ?? "");
                            setNotePinned(note.pinned);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-none text-text-muted hover:text-accent"
                          aria-label={note.pinned ? "Unpin note" : "Pin note"}
                          onClick={() => void toggleVaultNotePin(note.id)}
                        >
                          <Pin className={cn("h-3.5 w-3.5", note.pinned && "text-accent")} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-none text-text-muted hover:text-text-primary"
                          aria-label={note.archivedAt ? "Restore note" : "Archive note"}
                          onClick={() =>
                            void (note.archivedAt
                              ? restoreVaultNote(note.id)
                              : archiveVaultNote(note.id))
                          }
                        >
                          {note.archivedAt ? (
                            <RotateCcw className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-none text-text-muted hover:text-danger"
                          aria-label="Delete note"
                          onClick={() => {
                            if (window.confirm("Permanently delete this note?")) {
                              void deleteVaultNote(note.id);
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    {note.content && (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">
                        {note.content}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div>
            <form
              onSubmit={(event) => void handleSaveBookmark(event)}
              className="grid grid-cols-1 gap-3 border-b border-border bg-surface/20 p-6 md:grid-cols-12 md:px-10"
            >
              <input
                type="text"
                required
                maxLength={200}
                placeholder="Bookmark title"
                value={bmTitle}
                onChange={(event) => setBmTitle(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-3"
              />
              <input
                type="url"
                required
                placeholder="https://example.com"
                value={bmUrl}
                onChange={(event) => setBmUrl(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-xs text-text-primary outline-none focus:border-primary md:col-span-4"
              />
              <input
                type="text"
                placeholder="Tags (comma-separated)"
                value={bmTags}
                onChange={(event) => setBmTags(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-2"
              />
              <select
                value={bmProjectId}
                onChange={(event) => setBmProjectId(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none md:col-span-2"
              >
                <option value="">No Project</option>
                {(data?.projects ?? []).map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="bone" className="h-11 rounded-none md:col-span-1">
                <Plus className="h-4 w-4" />
              </Button>
              <input
                type="text"
                maxLength={4000}
                placeholder="Optional description"
                value={bmDescription}
                onChange={(event) => setBmDescription(event.target.value)}
                className="h-10 border border-border-strong bg-background px-3 text-xs text-text-primary outline-none focus:border-primary md:col-span-10"
              />
              {editingBookmarkId && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-none border-border-strong md:col-span-2"
                  onClick={resetBookmarkForm}
                >
                  Cancel Edit
                </Button>
              )}
            </form>

            {visibleBookmarks.length === 0 ? (
              <div className="p-16 text-center font-grotesk text-text-off">
                No bookmarks match your filter
              </div>
            ) : (
              <div className="divide-y divide-border border-b border-border">
                {visibleBookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className={cn(
                      "flex flex-col gap-2 px-6 py-4 transition-colors hover:bg-surface-raised/20 md:flex-row md:items-center md:px-10",
                      bm.archivedAt && "opacity-50",
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <a
                        href={bm.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-sm text-primary hover:text-accent"
                      >
                        <span className="truncate">{bm.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                      <p className="truncate font-mono-num text-[11px] text-text-off">
                        {bm.url}
                      </p>
                      {bm.description && (
                        <p className="text-xs text-text-secondary">{bm.description}</p>
                      )}
                      <div className="flex flex-wrap gap-2 font-grotesk text-[10px] text-text-muted">
                        {bm.projectId && (
                          <span className="text-accent">
                            {projectNameById.get(bm.projectId) ?? "Project"}
                          </span>
                        )}
                        {bm.tags.map((tag) => (
                          <span key={tag} className="border border-border px-1.5 py-0.5">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 rounded-none font-grotesk text-[10px] text-text-muted hover:text-text-primary"
                        onClick={() => {
                          setEditingBookmarkId(bm.id);
                          setBmTitle(bm.title);
                          setBmUrl(bm.url);
                          setBmDescription(bm.description ?? "");
                          setBmTags(bm.tags.join(", "));
                          setBmProjectId(bm.projectId ?? "");
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-none text-text-muted hover:text-text-primary"
                        aria-label={bm.archivedAt ? "Restore bookmark" : "Archive bookmark"}
                        onClick={() =>
                          void (bm.archivedAt
                            ? restoreVaultBookmark(bm.id)
                            : archiveVaultBookmark(bm.id))
                        }
                      >
                        {bm.archivedAt ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-none text-text-muted hover:text-danger"
                        aria-label="Delete bookmark"
                        onClick={() => {
                          if (window.confirm("Permanently delete this bookmark?")) {
                            void deleteVaultBookmark(bm.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
