# LifeOS

> **One workspace. Every part of life.**  
> A universal, privacy-conscious, local-first personal operating system.

## Status

LifeOS is currently in **v0.5 pre-release development** (`LIFEOS-001` foundation bootstrapped).

### Implemented in the current foundation
- Responsive dark-mode application shell (graphite & violet design tokens)
- Three-layer local-first architecture (UI/Hooks → Pure Domain Logic → Dexie/IndexedDB)
- Dexie v1 IndexedDB schema (`projects`, `tasks`, `habits`, `habitEntries`, `settings`) with compound unique `&[habitId+date]` constraint
- Zod domain validation schemas and timezone-safe date-only utilities
- PWA manifest and service-worker app-shell precaching (`vite-plugin-pwa`)
- Non-blocking browser storage persistence request (`navigator.storage.persist()`) and Storage Status view in Settings
- Vitest unit and IndexedDB persistence tests (`fake-indexeddb`)

### Planned milestones
- **Release 1 (v0.5 — private/pre-release):** Overview unified Today view, Projects & Tasks list workflows, Habits (`daily`, `weekdays`, `times_per_week` + streaks/heatmap), Command Palette (`Ctrl/Cmd + K`), and versioned JSON backup/restore.
- **Release 2 (v1.0 — planned public release):** Finance (single workspace currency, integer minor units, recurring templates, CSV import), Vault (Markdown + split preview, tags/pinning), cross-module project linking, and Analytics.

Cloud synchronization is intentionally deferred beyond v1.0.

## Tech Stack

- **UI:** React 19, TypeScript (strict), Tailwind CSS v4, shadcn/ui primitives, Lucide React, React Router
- **Local Persistence:** IndexedDB via Dexie + `dexie-react-hooks`
- **Validation:** Zod
- **Offline / PWA:** `vite-plugin-pwa`
- **Tooling:** Vite, Vitest, `fake-indexeddb`, `oxlint`

## Getting Started

No accounts, API keys, or environment variables are required.

```bash
npm install
npm run dev
```

## Scripts

```bash
npm run dev        # Start local Vite dev server
npm run typecheck  # Strict TypeScript check
npm run lint       # Run oxlint across src and tests
npm run test       # Run Vitest unit & Dexie integration tests
npm run build      # Type-check and build production PWA bundle
npm run preview    # Preview production build locally
```

## Documentation

- [`MASTER_SPEC.md`](./MASTER_SPEC.md) — Canonical product and engineering specification (v2.0)
- [`DECISIONS.md`](./DECISIONS.md) — Architectural and product decision log
- [`CHANGES.md`](./CHANGES.md) — Chronological implementation changelog

## License

MIT — see [`LICENSE`](./LICENSE).
