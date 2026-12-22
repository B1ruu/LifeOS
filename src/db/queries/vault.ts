import type { LifeOSDatabase } from "@/db/database";
import { db } from "@/db/database";
import { vaultBookmarkSchema, vaultNoteSchema, type VaultBookmark, type VaultNote } from "@/domain/vault/schemas";
import { nowIsoUtc } from "@/domain/shared/ids";

export async function listVaultNotes(database: LifeOSDatabase = db, includeArchived = false): Promise<VaultNote[]> {
  return (await database.notes.toArray()).filter((note) => includeArchived || !note.archivedAt).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
}
export async function getVaultNote(id: string, database: LifeOSDatabase = db): Promise<VaultNote | undefined> { return database.notes.get(id); }
export async function createVaultNote(value: VaultNote, database: LifeOSDatabase = db): Promise<VaultNote> { const note = vaultNoteSchema.parse(value); await database.notes.add(note); return note; }
export async function updateVaultNote(id: string, changes: Partial<VaultNote>, database: LifeOSDatabase = db): Promise<VaultNote> {
  const current = await database.notes.get(id); if (!current) throw new Error("Vault note not found");
  const note = vaultNoteSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.notes.put(note); return note;
}
export async function archiveVaultNote(id: string, database: LifeOSDatabase = db): Promise<VaultNote> { return updateVaultNote(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreVaultNote(id: string, database: LifeOSDatabase = db): Promise<VaultNote> { return updateVaultNote(id, { archivedAt: undefined }, database); }
export async function toggleVaultNotePin(id: string, database: LifeOSDatabase = db): Promise<VaultNote> {
  const note = await database.notes.get(id); if (!note) throw new Error("Vault note not found");
  return updateVaultNote(id, { pinned: !note.pinned }, database);
}
export async function deleteVaultNote(id: string, database: LifeOSDatabase = db): Promise<void> { await database.notes.delete(id); }

export async function listVaultBookmarks(database: LifeOSDatabase = db, includeArchived = false): Promise<VaultBookmark[]> {
  return (await database.bookmarks.toArray()).filter((bookmark) => includeArchived || !bookmark.archivedAt).sort((a, b) => a.title.localeCompare(b.title));
}
export async function getVaultBookmark(id: string, database: LifeOSDatabase = db): Promise<VaultBookmark | undefined> { return database.bookmarks.get(id); }
export async function createVaultBookmark(value: VaultBookmark, database: LifeOSDatabase = db): Promise<VaultBookmark> { const bookmark = vaultBookmarkSchema.parse(value); await database.bookmarks.add(bookmark); return bookmark; }
export async function updateVaultBookmark(id: string, changes: Partial<VaultBookmark>, database: LifeOSDatabase = db): Promise<VaultBookmark> {
  const current = await database.bookmarks.get(id); if (!current) throw new Error("Vault bookmark not found");
  const bookmark = vaultBookmarkSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.bookmarks.put(bookmark); return bookmark;
}
export async function archiveVaultBookmark(id: string, database: LifeOSDatabase = db): Promise<VaultBookmark> { return updateVaultBookmark(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreVaultBookmark(id: string, database: LifeOSDatabase = db): Promise<VaultBookmark> { return updateVaultBookmark(id, { archivedAt: undefined }, database); }
export async function deleteVaultBookmark(id: string, database: LifeOSDatabase = db): Promise<void> { await database.bookmarks.delete(id); }
