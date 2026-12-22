# Changes

## [1.0.0] - 2026-12-22
### Added
- Built `/finance` (`FinancePage`) with month selector, cash-flow KPI strip, due-recurring materialization, and tabs for Ledger, Budgets, Savings Goals, Recurring Templates, Categories, and CSV Import preview/import.
- Built `/vault` (`VaultPage`) for Notes and Bookmarks with search, project filter, archive toggle, pinning, comma-separated unique tags, and safe external `http`/`https` links.
- Built `/analytics` (`AnalyticsPage`) powered by `deriveAnalytics` with `7d`/`30d`/`90d`/`This Month` presets, custom date range, project filter, KPI strip, cash-flow bars, habit consistency bar, and expense breakdown by category.
- Added Finance, Vault, and Analytics routes (`src/app/router.tsx`), navigation entries (`src/components/layout/AppShell.tsx`), and search + quick note creation (`src/components/layout/CommandPalette.tsx`).
- Added cross-module summary strips on `ProjectDetailPage` (net cash flow, transaction count, linked notes/bookmarks, analytics link) and `OverviewPage` (monthly net cash flow pulse card and pinned notes).

### Fixed
- Loaded all Dexie v2 tables in `SettingsPage.tsx` before calling `parseBackupJson` so backup import previews detect existing v2 records accurately.
- Added local agent directories (`.agents/`, `.claude/`, `.codex/`, `.gemini/`, `Microsoft/`) to `.gitignore`.

## [0.5.0] - 2026-12-22
### Changed
- Refactored UI to sharp, high-density, hairline-ruled Retool-inspired workspace layout.
- Optimized bundle size by implementing route-level code-splitting using `React.lazy` and `Suspense`.
- Fixed Dexie database schema indexing for `recurringTemplates` to support `projectId` lookups.
- Corrected project deletion transaction handling in `deleteProject`.
