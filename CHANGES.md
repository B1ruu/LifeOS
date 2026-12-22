# Changes

## Unreleased
### Fixed
- Deleting a finance category now unlinks active and archived recurring templates in the same transaction as budgets and payments. Finance forms ignore selections that are no longer available.
- Backup exports include their own timestamp and update only the local backup timestamps. The restore preview reads one consistent snapshot and rejects unsupported time zones before import.
- Tasks now exposes archived items for restoration, keeps the chosen view on reload and shows newly captured tasks even when they fall outside the current filter. Upcoming and overdue lists sort by due date.
- Overview opens the overdue task list directly and counts only active habits scheduled for today.

### Tests
- Added regression coverage for recurring payments after category deletion, backup metadata and validation, deadline ordering, mobile archive and restore, and Overview navigation and habit totals.

## [1.0.0] - 2026-12-22
### Added
- Added public release notes (`docs/RELEASE_NOTES_v1.0.0.md`).
- Added GitHub issue templates (`.github/ISSUE_TEMPLATE/bug_report.yml`, `feature_request.yml`, `config.yml`) and pull request template (`.github/PULL_REQUEST_TEMPLATE.md`).
- Documented browser support boundaries, local-only limitations, and issue-reporting guidelines in `README.md`.

### Changed
- Finalized `package.json` and `ROADMAP.md` for the `v1.0.0` public release.

## [0.9.0] - 2026-12-22
### Added
- Added large-workspace backup/restore/merge stress test (`tests/integration/large-workspace.test.ts`, 1,000+ linked records across all tables).
- Added production PWA E2E test (`tests/e2e/pwa-production.spec.ts`, `playwright.prod.config.ts`, `npm run test:e2e:prod`) verifying `/manifest.webmanifest`, Workbox service worker activation, offline deep-route reloads, and offline IndexedDB persistence against `dist/`.
- Added static hosting and security header configs for Vercel (`vercel.json`), Netlify (`netlify.toml`), and Cloudflare Pages (`public/_redirects`).
- Added GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `typecheck`, `lint`, `test`, and `build` on `main`.
- Added `docs/RELEASE_CHECKLIST.md` and `docs/MIGRATION_AND_COMPATIBILITY.md` for feature-freeze sign-off and schema/backup stability.
- Added `npm run verify` one-command release gate in `package.json`.

### Changed
- Aligned `theme_color` and `background_color` in `index.html` and `vite.config.ts` to `#151515` and added `<link rel="apple-touch-icon" href="/icons/icon.svg" />`.
- Updated `ROADMAP.md` and `README.md` for `v0.9.0` Release Candidate.

## [0.8.0] - 2026-12-22
### Added
- Added user-facing Privacy & Backup Guide (`docs/PRIVACY_AND_BACKUP.md`) linked from `README.md`.
- Added downloadable sample CSV (`lifeos-sample-transactions.csv`) and inline column/duplicate guidance in Finance CSV Import.
- Added full-journey Playwright E2E test (`tests/e2e/beta-journey.spec.ts`) covering linked project CRUD, backup export, IndexedDB wipe, Replace restore, and offline navigation.

### Changed
- Replaced blank `null` initial renders in `TasksPage`, `ProjectDetailPage`, and `HabitsPage` with hairline loading indicators.
- Upgraded empty states across Tasks, Projects, and Habits with plain-language guidance and direct create buttons.
- Clarified local-only browser storage, `Last backup` timestamp, and Merge vs. Replace restore behavior in `SettingsPage`.

## [0.7.0] - 2026-12-22
### Added
- Added `ROADMAP.md` defining milestones from v0.6 stabilization through public v1.0 release.
- Added Playwright browser E2E smoke suite (`playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `npm run test:e2e`) covering single `<main>` landmarks across all 8 routes, keyboard `Ctrl+K` navigation, focus trapping, 390px mobile horizontal-overflow checks, backup validation errors, v1 backup preview counts, and JSON backup download.
- Added backup file `.json` extension and 25 MB size validation, 14-day backup reminder banner, full 13-table backup preview list, and accessible form labels in `SettingsPage.tsx`.
- Added delete confirmation guards, explicit `aria-label` attributes, and `?project=<id>` cross-module deep links across Finance, Vault, Analytics, and Project Detail.

### Changed
- Wrapped `readBackupData` in `src/db/backup.ts` inside a single read-only Dexie transaction for snapshot consistency.
- Fixed single `<main>` landmark structure across module pages and improved mobile header/layout responsiveness.
- Configured Rollup `manualChunks` in `vite.config.ts` (`vendor-lucide`, `vendor-dexie`, `vendor-zod`, `vendor-react`) eliminating the >500 kB bundle warning.
- Upgraded `zod` (`^4.6.7`), `vitest` (`^5.1.2`), `vite-plugin-pwa` (`^1.3.0`), and added `@playwright/test` (`^1.66.1`).

## [0.6.0] - 2026-12-22
### Added
- Built `/finance` (`FinancePage`) with month selector, cash-flow KPI strip, due-recurring materialization, and tabs for Ledger, Budgets, Savings Goals, Recurring Templates, Categories, and CSV Import preview/import.
- Built `/vault` (`VaultPage`) for Notes and Bookmarks with search, project filter, archive toggle, pinning, comma-separated unique tags, and safe external `http`/`https` links.
- Built `/analytics` (`AnalyticsPage`) powered by `deriveAnalytics` with `7d`/`30d`/`90d`/`This Month` presets, custom date range, project filter, KPI strip, cash-flow bars, habit consistency bar, and expense breakdown by category.
- Wired Finance, Vault, and Analytics into `router.tsx`, `AppShell.tsx`, `CommandPalette.tsx`, `OverviewPage.tsx`, and `ProjectDetailPage.tsx`.
- Expanded unit and fake-IndexedDB integration tests to 51 passing tests (including v2 backup merge/replace round-trip and category deletion reference cleanup).

### Fixed
- Loaded all Dexie v2 tables in `SettingsPage.tsx` before calling `parseBackupJson` so backup import previews detect existing v2 records accurately.
- Added local agent directories and Playwright artifacts to `.gitignore`.

## [0.5.0] - 2026-12-22
### Changed
- Refactored UI to sharp, high-density, hairline-ruled Retool-inspired workspace layout.
- Optimized bundle size by implementing route-level code-splitting using `React.lazy` and `Suspense`.
- Fixed Dexie database schema indexing for `recurringTemplates` to support `projectId` lookups.
- Corrected project deletion transaction handling in `deleteProject`.
