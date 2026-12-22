import { z } from "zod";
import { isoTimestampSchema } from "@/domain/schemas";

const tagListSchema = z.array(z.string().trim().min(1).max(40)).refine((tags) => new Set(tags).size === tags.length, { message: "Tags must be unique." });
const projectLinkSchema = z.string().uuid().optional();
const safeWebUrlSchema = z.string().url().refine((value) => {
  try { const protocol = new URL(value).protocol; return protocol === "http:" || protocol === "https:"; }
  catch { return false; }
}, { message: "URL must use http or https." });

export const vaultNoteSchema = z.object({
  id: z.string().uuid(),
  projectId: projectLinkSchema,
  title: z.string().trim().min(1, "Note title is required").max(200),
  content: z.string().max(1_000_000),
  tags: tagListSchema,
  pinned: z.boolean(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type VaultNote = z.infer<typeof vaultNoteSchema>;

export const vaultBookmarkSchema = z.object({
  id: z.string().uuid(),
  projectId: projectLinkSchema,
  title: z.string().trim().min(1, "Bookmark title is required").max(200),
  url: safeWebUrlSchema,
  description: z.string().max(4000).optional(),
  tags: tagListSchema,
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type VaultBookmark = z.infer<typeof vaultBookmarkSchema>;
