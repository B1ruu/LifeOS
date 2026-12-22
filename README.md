# LifeOS

> **One workspace. Every part of life.**  
> A local-first personal workspace for the daily loop and the bigger picture.

LifeOS (**v1.0.0** — see [`docs/RELEASE_NOTES_v1.0.0.md`](./docs/RELEASE_NOTES_v1.0.0.md)) brings projects, tasks, habits, finance, a personal vault, and cross-module analytics together in one responsive app. Data stays on the device and works offline after the app has loaded.

## Modules and routes

- **Overview** — `/overview`: today's tasks and habits, overdue work, upcoming deadlines, and project progress.
- **Tasks** — `/tasks` opens Today. Upcoming and Overdue sort by due date. All includes undated tasks. Use Completed to reopen finished tasks and Archived (`/tasks?view=archived`) to restore archived tasks.
- **Projects** — `/projects` and `/projects/:projectId`: project status, progress, and linked tasks.
- **Habits** — `/habits`: schedules, check-ins, streaks, weekly stats, and completion history.
- **Finance** — `/finance`: transactions, categories, budgets, savings goals, recurring transactions, and CSV import.
- **Vault** — `/vault`: searchable notes and bookmarks with tags, pins, and optional project links.
- **Analytics** — `/analytics`: date-range summaries for tasks, habits, and finance.
- **Settings** — `/settings`: workspace preferences, storage status, and JSON backup/restore.

Use `Ctrl+K` (Windows/Linux) or `Cmd+K` (macOS) to open the command palette for navigation, offline search, and quick creation.

## Local-first privacy

LifeOS stores workspace data in browser IndexedDB through Dexie. It has no backend, account service, cloud sync, or network data upload. The app can be used offline once loaded; browser storage can still be cleared by the user or browser, so keep a backup when the data matters.

## Backup and restore

Settings can export a versioned JSON backup or import one in merge or replace mode. The current format includes v1.0 finance and vault records. It remains compatible with v0.5 version 1 backups: absent v1.0 arrays are treated as empty. Import validates records and links before writing, and applies the import in one IndexedDB transaction.

## Getting started

Node.js and npm are required. No accounts, API keys, or environment variables are needed.

```bash
npm install
npm run dev
```

## Commands

```bash
npm run dev        # Start the local Vite development server
npm run typecheck  # Run strict TypeScript checks
npm run lint       # Lint src and tests with oxlint
npm run test       # Run unit and fake-IndexedDB integration tests
npx playwright install chromium firefox webkit # Install browsers for E2E checks
npm run test:e2e   # Run dev E2E smoke and beta-journey tests
npm run test:e2e:prod # Verify built PWA manifest, service worker, and offline reload
npm run build         # Type-check and build the production PWA bundle
npm run preview       # Preview the production build locally
npm run verify        # Run typecheck, lint, unit/integration tests, and build
```

## Static hosting

Try the live app at [lifeos-orpin-psi.vercel.app](https://lifeos-orpin-psi.vercel.app/). LifeOS is a static single-page PWA (`dist/`). The GitHub repository is connected to Vercel for production deployments on push. SPA routing, security headers, and service-worker cache headers are configured in `vercel.json`; Netlify and Cloudflare Pages configuration is also included.

## Browser support and limitations

- **Browser testing:** Automated smoke tests run on Chromium, Firefox, and WebKit, including a 390 px responsive viewport. Installed PWA behavior on physical Android and iOS devices still needs manual verification.
- **Single-device only:** No accounts, telemetry, server backend, or background cloud sync.
- **Storage eviction:** Browsers can clear IndexedDB when site data is cleared, in Private/Incognito windows, or under storage pressure. Export a JSON backup from **Settings** regularly.

## Reporting issues

Use the GitHub bug report or feature request templates in `.github/ISSUE_TEMPLATE/`. Never attach personal backup `.json` files to public issues.

## Documentation

- [`docs/RELEASE_NOTES_v1.0.0.md`](./docs/RELEASE_NOTES_v1.0.0.md) — v1.0.0 public release notes
- [`docs/PRIVACY_AND_BACKUP.md`](./docs/PRIVACY_AND_BACKUP.md) — Local-first storage, privacy, and backup/restore guide
- [`docs/RELEASE_CHECKLIST.md`](./docs/RELEASE_CHECKLIST.md) — Release verification checklist
- [`docs/MIGRATION_AND_COMPATIBILITY.md`](./docs/MIGRATION_AND_COMPATIBILITY.md) — Schema freeze, Dexie v1→v2 migrations, and backup compatibility
- [`ROADMAP.md`](./ROADMAP.md) — Roadmap from v0.6 through public v1.0
- [`MASTER_SPEC.md`](./MASTER_SPEC.md) — Product and engineering specification
- [`DECISIONS.md`](./DECISIONS.md) — Architectural and product decisions
- [`CHANGES.md`](./CHANGES.md) — Implementation changelog

## License

MIT — see [`LICENSE`](./LICENSE).
