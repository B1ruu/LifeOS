# LifeOS — Master Product & Engineering Specification

> **One workspace. Every part of life.**  
> A universal, privacy-conscious, local-first personal operating system.

| Document field | Value |
| :--- | :--- |
| Product | LifeOS |
| Specification | Master Product & Engineering Specification |
| Version | 2.0 |
| Status | Approved implementation baseline |
| Repository | `lifeos` |
| Repository state | Greenfield bootstrap complete (`LIFEOS-001`) |
| Visibility | Public repository planned; v0.5 remains private/pre-release |
| License | MIT |
| Primary platform | Responsive Progressive Web App |
| Architecture | Three-layer local-first application |
| Persistence | IndexedDB through Dexie |
| Cloud sync | Explicitly deferred beyond v1.0 |
| Last updated | 22 December 2026 |

## How to use this document

This file is the canonical source of truth for LifeOS product scope, architecture, data semantics and implementation standards. It is intended to be used by Codex, Claude Code and human contributors.

### Requirement language
- **MUST / MUST NOT**: mandatory requirement.
- **SHOULD / SHOULD NOT**: strong recommendation; deviations require a reason.
- **MAY**: optional capability.

### Agent instructions
1. Read this document before implementing or changing product architecture.
2. Build incrementally in the release order defined here.
3. Do not silently add features that are explicitly deferred.
4. Do not introduce abstractions, dependencies or infrastructure without a concrete need.
5. Do not claim a feature is complete unless it works end-to-end and relevant checks pass.
6. Update `CHANGES.md` for every meaningful implementation change.
7. Record meaningful architectural decisions in `DECISIONS.md`.
8. Preserve all established business rules, especially local-first persistence, money arithmetic, timezone-safe habit calculations and backup compatibility.
9. If an implementation detail must change, document the reason and update this specification or a decision record rather than allowing the code and documentation to drift.

# 1. Product vision

## 1.1 What is LifeOS?

LifeOS is a personal operating system: one interface for organizing and understanding the different areas of a person's life.

The full v1.0 product contains six connected modules:
1. **Overview** — a daily command centre.
2. **Projects & Tasks** — goals, projects, responsibilities and execution.
3. **Habits** — routines, check-ins and consistency.
4. **Finance** — income, expenses, budgets, recurring transactions and savings goals.
5. **Vault** — Markdown notes, bookmarks, ideas and reference material.
6. **Analytics** — useful insights derived from activity across the other modules.

LifeOS must feel like one coherent product, not six unrelated CRUD applications behind a sidebar.

## 1.2 Product promise

A person should be able to open LifeOS, understand what needs attention, record important activity and review progress without needing several disconnected applications.

LifeOS must be useful:
- Without creating an account.
- Without an internet connection for core workflows after the application has been installed/cached.
- Without AI.
- Without a paid subscription.
- Without sending personal information to a third-party service.

Cloud synchronization is not part of v1.0. The initial product is local-first and single-device. Do not build custom sync or Supabase integration in the v0.5 or v1.0 milestones.

## 1.3 Product principles

- **Local-first by default:** Core data is stored locally. Local writes must not wait for a network request.
- **User ownership and portability:** Users can export, back up, restore and migrate their information. Backup formats must be versioned and documented.
- **Privacy by design:** Collect as little data as possible. Do not transmit personal data to third-party services.
- **Coherent experience:** Shared navigation, command palette, settings, search and interaction patterns must work consistently across modules.
- **Modular without overengineering:** Keep module boundaries clear, using a deliberately lean three-layer architecture. Do not introduce generic repository abstractions or a sync framework before they are needed.
- **Honest analytics:** Visualizations must derive from real data and clearly describe what they measure. Do not create arbitrary or manipulative "life scores".
- **Progressive complexity:** Release a useful core daily loop first, then add the remaining modules and cross-module insights.

# 2. Goals, non-goals and release strategy

## 2.1 Product goals
- Deliver a reliable personal productivity and management workspace.
- Make core functionality available offline.
- Make local persistence reliable and explain browser storage risks.
- Provide simple versioned JSON backup and restore.
- Establish a maintainable, three-layer architecture.
- Provide a polished graphite-and-violet responsive interface.
- Connect modules through practical project relationships.
- Keep the product usable without accounts, AI or paid services.

## 2.2 Explicit non-goals through v1.0
- Custom cloud synchronization, Supabase authentication or database integration, multi-device real-time collaboration, or end-to-end encrypted cloud sync.
- Multi-currency transactions or per-transaction currency selection.
- Bank account aggregation or bank APIs; investment advice, tax filing or accounting compliance.
- Kanban drag-and-drop; task subtasks and nested task trees.
- Nested Vault folders; binary image/file attachments in Vault.
- Activity History feed.
- Native iOS or Android applications.
- AI assistant as a required feature; plugin marketplace; public sharing or social profiles; team workspaces.
- File System Access API automatic local-folder backups.

## 2.3 Release strategy

### Release 1 — v0.5: Core Daily Loop (private/pre-release)
Scope: Greenfield application bootstrap, three-layer architecture, PWA manifest & service-worker caching, IndexedDB/Dexie persistence, storage persistence request & storage status, versioned JSON backup & restore, Settings, Overview unified Today view, Projects & Tasks list views, Habits (`daily`, `weekdays`, `times_per_week`), and Command Palette (`Ctrl/Cmd + K`).

### Release 2 — v1.0: Full Personal OS (first planned public release)
Adds: Finance (single workspace currency, integer minor units, recurring templates generating actual transactions, CSV import with manual mapping & preview), Vault (plain Markdown editor + split preview, flat tags & pinning), optional direct `projectId` cross-module linking from Finance transactions and Vault notes/bookmarks, Analytics, and public launch hardening.

# 3. Information architecture and navigation

Full v1.0 navigation: Overview, Projects & Tasks, Habits, Finance, Vault, Analytics, plus Command Palette and Settings. During v0.5, only Overview, Projects & Tasks, Habits, and Settings are exposed.

Routes:
```text
/
  /overview
  /projects
  /projects/:projectId
  /tasks
  /habits
  /finance
  /finance/transactions
  /finance/budgets
  /finance/goals
  /vault
  /vault/notes/:noteId
  /vault/bookmarks
  /analytics
  /settings
  /settings/appearance
  /settings/preferences
  /settings/data
  /settings/storage
```

# 4. Data model, Dexie schema, and domain rules

## 4.1 Core entities
- **Project:** `id`, `name`, `description?`, `status` (`planned | active | on_hold | completed`), `priority` (`low | medium | high | urgent`), `startDate?`, `dueDate?`, `color?`, `createdAt`, `updatedAt`, `archivedAt?`
- **Task:** `id`, `projectId?`, `title`, `description?`, `status` (`todo | in_progress | done`), `priority`, `dueDate?`, `position`, `tags`, `completedAt?`, `createdAt`, `updatedAt`, `archivedAt?` (no `parentTaskId` in v1.0)
- **Habit:** `id`, `name`, `description?`, `schedule` (`daily` | `weekdays` (ISO 1–7) | `times_per_week` (count 1–7)), `color?`, `icon?`, `createdAt`, `updatedAt`, `archivedAt?`
- **HabitEntry:** `id`, `habitId`, `date` (`YYYY-MM-DD` in configured timezone), `completed`, `createdAt`, `updatedAt`
- **UserSettings:** `id: "local"`, `theme` (`dark | light | system`), `currency` (ISO 4217), `timezone`, `dateFormat`, `weekStartsOn` (ISO 1–7), `dashboardWidgets`, `lastBackupAt?`, `createdAt`, `updatedAt`
- **v1.0 Finance:** `Transaction` (`projectId?`, `type`, `amountMinor`, `categoryId?`, `description?`, `date`, `recurringInstanceId?`, `archivedAt?`), `FinanceCategory`, `Budget` (`month: YYYY-MM`, `amountMinor`), `SavingsGoal`, `RecurringTransactionTemplate`, `RecurringTransactionInstance`
- **v1.0 Vault:** `VaultNote` (`projectId?`, `title`, `content` Markdown, `tags`, `pinned`, `archivedAt?`), `VaultBookmark` (`projectId?`, `title`, `url`, `description?`, `tags`, `archivedAt?`)

## 4.2 Dexie indexes & migrations
- Projects: `id, status, archivedAt, dueDate`
- Tasks: `id, projectId, status, dueDate, archivedAt, position`
- Habits: `id, archivedAt`
- Habit entries: `id, habitId, date, &[habitId+date]` (unique compound index with `&`)
- Settings: `id`
- v1.0 Transactions: `id, date, type, categoryId, projectId, archivedAt`
- v1.0 Budgets: `id, month, categoryId`
- v1.0 Recurring templates: `id, isActive, nextOccurrenceDate`
- v1.0 Recurring instances: `id, templateId, occurrenceDate, &[templateId+occurrenceDate]` (unique compound index with `&`)
- v1.0 Notes: `id, projectId, pinned, archivedAt`
- v1.0 Bookmarks: `id, projectId, archivedAt`

## 4.3 Critical domain calculations
- **Project progress:** `completed eligible tasks / total eligible tasks * 100` (exclude archived tasks; show "No tasks" when 0 eligible).
- **Habit streaks:** Date-only in configured timezone. `daily` counts consecutive scheduled days; `weekdays` ignores unscheduled days; `times_per_week` counts consecutive successful calendar weeks (respecting `weekStartsOn`, in-progress week doesn't break streak, distinct dates count once).
- **Money (v1.0):** Integer minor units only; currency exponent from metadata; single workspace currency; no binary floating-point totals.
- **Cross-module linking (v1.0):** Direct optional `projectId` FKs on `Task`, `Transaction`, `VaultNote`, `VaultBookmark`. Deleting a project must unlink (`projectId = undefined`) inside a Dexie transaction rather than cascade-deleting linked records.
- **Backup compatibility:** Versioned JSON envelope (`format: "lifeos-backup"`, `version: 1` for v0.5). When v1.0 adds Finance/Vault tables, v1.0 import MUST accept v0.5 backups cleanly by defaulting missing v1.0 arrays to `[]` (or bumping to `version: 2` with an explicit v1 → v2 migrator).

# 5. Technical architecture — three layers

1. **Layer 1 — UI & Reactive Hooks:** React pages/components, `useLiveQuery` from `dexie-react-hooks`, local React state (no Zustand).
2. **Layer 2 — Pure Domain Logic (`src/domain/`):** Pure TypeScript functions + Zod schemas. No React, no Dexie, no browser storage calls.
3. **Layer 3 — Dexie Database (`src/db/`):** Typed `LifeOSDatabase`, versioned migrations, indexed queries, multi-table transactions, JSON backup/restore. No generic `Repository<T>` wrappers, no Supabase, no sync outbox.

## Design tokens (graphite & violet)
`background: #09090B`, `surface: #111114`, `surface-elevated: #18181D`, `border: #27272F`, `primary: #8B5CF6`, `primary-hover: #7C3AED`, `text-primary: #F4F4F5`, `text-secondary: #A1A1AA`, `success: #22C55E`, `warning: #F59E0B`, `danger: #EF4444`.

# 6. Testing & quality gates

- **Unit & Integration (`vitest` + `fake-indexeddb`):** Pure domain calculations, Zod validation, Dexie persistence across reopen, compound unique constraints, migrations, backup round trips.
- **E2E Smoke (`playwright`, added later in v0.5/v1.0):** Core journeys, offline app-shell reload, backup export/restore.
- **Gates:** `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, and `CHANGES.md` updated.

# 7. Repository documentation layout

Keep root documentation lean: `README.md`, `MASTER_SPEC.md`, `DECISIONS.md`, `CHANGES.md`, `LICENSE` (no duplicate `docs/DECISIONS.md`).

# 8. Implementation roadmap

1. **LIFEOS-001** — Greenfield bootstrap (foundation, shell, Dexie v1, PWA, storage safeguards, Vitest).
2. **LIFEOS-002** — Design system and responsive navigation polish.
3. **LIFEOS-003** — Projects and Tasks domain logic and persistence.
4. **LIFEOS-004** — Projects and Tasks UI and list views.
5. **LIFEOS-005** — Habit scheduling, check-ins and streak calculations.
6. **LIFEOS-006** — Habit UI and history/heatmap.
7. **LIFEOS-007** — Overview unified Today view.
8. **LIFEOS-008** — Command Palette (`Ctrl/Cmd + K`).
9. **LIFEOS-009** — Versioned JSON backup and restore.
10. **LIFEOS-010** — v0.5 hardening and acceptance testing.
11. **LIFEOS-011+** — Finance, Vault, cross-module project linking, Analytics, and v1.0 public launch.
