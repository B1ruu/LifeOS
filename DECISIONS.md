# Architectural & Product Decisions

## 2026-12-22 — ADR-001: Lean Three-Layer Local-First Architecture
- **Decision:** Use a three-layer architecture (`UI + Dexie useLiveQuery` → `Pure Domain Logic + Zod` → `Dexie DB`). Do not introduce Zustand, generic `Repository<T>` wrappers, or Supabase/cloud sync in v0.5 or v1.0.
- **Rationale:** Keeps domain logic 100% pure and unit-testable while eliminating unnecessary boilerplate for a single-storage local-first application.

## 2026-12-22 — ADR-002: Tailwind CSS v4 + shadcn/ui + oxlint
- **Decision:** Use Tailwind CSS v4 (`@tailwindcss/vite`) with semantic `@theme` tokens matching the graphite-and-violet palette, shadcn/ui primitives, and `oxlint` for linting.
- **Rationale:** Fast zero-config setup with strict semantic tokens and minimal tooling overhead.

## 2026-12-22 — ADR-003: Dexie Unique Compound Indexes & fake-indexeddb
- **Decision:** Prefix unique compound indexes with `&` (e.g. `&[habitId+date]`) so IndexedDB enforces one check-in per habit per date at the storage layer, and use `fake-indexeddb` for Vitest database integration tests.
- **Rationale:** Guarantees storage-level uniqueness and enables fast, deterministic persistence tests in Node without a browser harness.

## 2026-12-22 — ADR-004: Root-Level DECISIONS.md & Backup Forward-Compatibility
- **Decision:** Keep `DECISIONS.md` at the repository root (no duplicate `docs/DECISIONS.md`). When v1.0 expands backup payloads with Finance and Vault tables, v0.5 backups (`version: 1`) must import cleanly by defaulting absent v1.0 arrays to `[]` (or migrating via a version bump).
- **Rationale:** Avoids split documentation and guarantees early v0.5 backups remain restorable in v1.0.

## 2026-12-22 — ADR-005: Visual Direction Shift to Warm Obsidian & Amber
- **Decision:** Replace the initial zinc-and-violet palette and system font fallback with **Warm Obsidian & Amber** (`#0B0A09` / `#131210` surfaces, `#F3EFE6` warm bone text, `#E59A4B` restrained amber accent) paired with `Instrument Serif` (display headings), `Plus Jakarta Sans` (UI), and `JetBrains Mono` (dates, streaks, counts, shortcuts).
- **Rationale:** Eliminates the generic dark-purple SaaS aesthetic, strengthens typographic hierarchy, and improves daily usability across all modules.
