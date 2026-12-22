import { describe, expect, it } from "vitest";
import { vaultBookmarkSchema, vaultNoteSchema } from "@/domain/vault/schemas";
import { createId } from "@/domain/shared/ids";

const now = "2026-12-22T12:00:00.000Z";

describe("Vault schemas", () => {
  it("accepts notes with flat unique tags, pinning, and optional project links", () => {
    const projectId = createId();
    expect(vaultNoteSchema.parse({ id: createId(), projectId, title: "Reference", content: "## Notes", tags: ["work", "reading"], pinned: true, createdAt: now, updatedAt: now })).toMatchObject({ projectId, pinned: true });
    expect(vaultNoteSchema.parse({ id: createId(), title: "Empty note", content: "", tags: [], pinned: false, createdAt: now, updatedAt: now }).content).toBe("");
    expect(() => vaultNoteSchema.parse({ id: createId(), title: "Duplicate tags", content: "", tags: ["same", "same"], pinned: false, createdAt: now, updatedAt: now })).toThrow();
    expect(() => vaultBookmarkSchema.parse({ id: createId(), title: "Duplicate bookmark tags", url: "https://example.com", tags: ["same", "same"], createdAt: now, updatedAt: now })).toThrow();
    expect(() => vaultNoteSchema.parse({ id: createId(), title: "   ", content: "Body", tags: [], pinned: false, createdAt: now, updatedAt: now })).toThrow("Note title is required");
  });
  it("accepts HTTP(S) bookmarks and rejects unsafe protocols", () => {
    const base = { id: createId(), title: "Safe link", description: "Docs", tags: [], createdAt: now, updatedAt: now };
    expect(vaultBookmarkSchema.parse({ ...base, url: "https://example.com/docs" }).url).toBe("https://example.com/docs");
    expect(vaultBookmarkSchema.parse({ ...base, id: createId(), url: "http://example.com" }).url).toBe("http://example.com");
    expect(() => vaultBookmarkSchema.parse({ ...base, url: "javascript:alert(1)" })).toThrow();
    expect(() => vaultBookmarkSchema.parse({ ...base, url: "data:text/html,hello" })).toThrow();
    expect(() => vaultBookmarkSchema.parse({ ...base, url: "ftp://example.com/file" })).toThrow();
  });
});
