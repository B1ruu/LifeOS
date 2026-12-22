# LifeOS v1.0.0

**One workspace. Every part of life.**  
LifeOS v1.0.0 is a universal, privacy-conscious, local-first personal operating system built as a responsive Progressive Web App (PWA).

**Try the live app:** [lifeos-orpin-psi.vercel.app](https://lifeos-orpin-psi.vercel.app/)

## Highlights

- **Eight integrated modules:** Overview, Tasks, Projects (with scoped detail views), Habits, Finance (ledger, budgets, savings goals, recurring templates, categories, and CSV import with sample template), Vault (searchable notes & bookmarks with tags and pins), Cross-Module Analytics, and Settings.
- **Fast keyboard navigation:** `Ctrl+K` / `Cmd+K` command palette with offline search, module navigation, and quick capture.
- **Local-first & offline-ready:** All workspace data lives in your browser's IndexedDB (`lifeos-db`, Dexie v2 across 13 tables). Once loaded, the Workbox service worker serves every route offline.
- **Safe JSON backup & restore:** Single-transaction snapshot exports, `.json` and 25 MB validation guards, full 13-table preview, atomic **Merge** (idempotent) or **Replace** restores, 14-day backup reminders, and backward compatibility with `v0.5` backups.
- **Production static hosting & CI:** Ready-to-deploy SPA routing and security headers for Vercel (`vercel.json`), Netlify (`netlify.toml`), and Cloudflare Pages (`public/_redirects`), plus GitHub Actions CI.

## Browser Support & Limitations

- **Browser testing:** Automated smoke tests cover Chromium, Firefox, and WebKit on desktop, plus a 390 px responsive viewport. Installed PWA behavior on physical Android and iOS devices is not covered by the automated suite.
- **Single-device, local-only storage:** LifeOS v1.0 has no accounts, servers, telemetry, or cloud sync.
- **Backup responsibility:** Browser storage can be cleared when clearing site data, using Private/Incognito mode, or hitting OS storage eviction (notably Safari ITP). Export a JSON backup from **Settings** regularly—see [`docs/PRIVACY_AND_BACKUP.md`](./PRIVACY_AND_BACKUP.md).

## Upgrading from v0.5–v0.9

- In-browser workspaces upgrade automatically from Dexie schema `v1` (`v0.5`) to `v2` (`v0.6`–`v1.0`) without deleting existing data.
- Backups exported from `v0.5`–`v0.9` restore cleanly into `v1.0.0`—see [`docs/MIGRATION_AND_COMPATIBILITY.md`](./MIGRATION_AND_COMPATIBILITY.md).

## Reporting Issues

Found a bug or rough edge? Open an issue on GitHub using the bug report or feature request template (please never attach personal backup JSON files to public issues).
