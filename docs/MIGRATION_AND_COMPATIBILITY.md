# Schema Stability, Migrations & Compatibility

LifeOS v1.0.0 documents the current local database schema and JSON backup contract.

## IndexedDB Schema (Dexie)

- **Database name:** `lifeos-db`
- **Current schema version:** `2`
- **Upgrade path:** Users upgrading from `v0.5` (Dexie schema v1: 5 tables) to `v1.0` (Dexie schema v2: 13 tables) are upgraded automatically in place by Dexie without deleting existing projects, tasks, habits, habit entries, or settings.

| Schema Version | Tables |
| --- | --- |
| **v1** (`v0.5`) | `projects`, `tasks`, `habits`, `habitEntries`, `settings` |
| **v2** (`v0.6`–`v1.0`) | All v1 tables + `transactions`, `categories`, `budgets`, `savingsGoals`, `recurringTemplates`, `recurringInstances`, `notes`, `bookmarks` |

## Backup Format Compatibility

- **Envelope:** `{ format: "lifeos-backup", version: 1, exportedAt, data }`
- **Forward & backward tolerance:**
  - Backups exported from `v0.5` (missing Release 2 tables) are automatically normalized with empty arrays for Finance and Vault tables and restore cleanly into `v1.0`.
  - Backups exported from `v0.6`–`v0.9` include all 13 tables and restore cleanly with full project/category/recurring links preserved.
- **Validation guards:**
  - Non-JSON files and files exceeding 25 MB are rejected before parsing.
  - All payloads pass Zod schema validation and cross-table reference checks before any write transaction begins.
  - Exports run inside a single read-only Dexie transaction; imports run inside a single atomic read-write transaction.

## Browser Support & Storage Boundaries

- **Browser testing:** Automated smoke tests cover Chromium, Firefox, and WebKit on desktop, plus a 390 px responsive viewport. Installed PWA behavior on physical Android and iOS devices still needs manual verification.
- **Local-only storage:** All workspace data lives in your browser's IndexedDB. LifeOS has no accounts, servers, or background cloud sync.
- **Storage eviction:** Browsers may clear site data when you clear browsing history, run in Private/Incognito mode, or hit low-disk eviction (especially Safari ITP after extended inactivity). Export a JSON backup from **Settings** regularly—LifeOS reminds you after 14 days without an export.
