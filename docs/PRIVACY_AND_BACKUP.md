# LifeOS Privacy & Backup Guide

LifeOS is **local-first** and **single-device**. Your workspace data lives strictly in your browser's local storage (IndexedDB) and is never uploaded to a server.

## Where your data lives
- **Storage engine:** Browser IndexedDB (`lifeos-db` via Dexie).
- **Network traffic:** Zero analytics, zero accounts, zero cloud sync. After the app loads once, it works fully offline via its service worker.
- **Browser isolation:** Data stored in Chrome is separate from Firefox, Edge, Safari, or private/incognito windows.

## Why backups matter
Even when persistent storage is granted (`Settings → Verify Persistence`), browsers can still clear site data if you:
- Clear browsing data / site cookies & storage,
- Use private/incognito browsing,
- Uninstall the browser or switch devices, or
- Run critically low on disk space.

LifeOS reminds you in **Settings** whenever no backup has been exported or your last backup is more than **14 days** old.

## Exporting a backup
1. Open **Settings → Disaster Recovery Protocols**.
2. Click **Export Workspace State**.
3. Save the downloaded `lifeos-backup-YYYY-MM-DD.json` file somewhere safe (local folder, USB drive, or your own cloud drive).

The export runs inside a single read-only IndexedDB transaction so every table (Projects, Tasks, Habits, Finance, Vault, and Settings) is captured as one consistent snapshot.

## Restoring a backup (Merge vs. Replace)
1. Open **Settings → Disaster Recovery Protocols** and click **Import JSON Backup**.
2. Select your `.json` backup file (up to 25 MB). LifeOS validates every record and cross-module link before writing anything, then shows a **Backup preview** with record counts and any conflicts or warnings.
3. Choose how to apply it:
   - **Merge backup:** Keeps your existing workspace records and inserts/updates records from the backup by ID. Best when combining data or recovering deleted items.
   - **Replace workspace:** Clears all current workspace tables and restores the backup verbatim in a single transaction. Best when moving to a new browser or rolling back to a known state.

## Version compatibility
Current backups include all v0.5 daily-loop tables plus Finance and Vault tables. Older **v0.5 (version 1)** backups remain supported: missing Finance and Vault arrays are treated as empty during import.
