# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary user is the developer (personal driver) using LifeOS as a private workspace for daily planning, project tracking, and habit management. A future secondary audience includes privacy-conscious power users seeking an offline-first alternative to Notion or Todoist.

## Product Purpose
LifeOS exists to provide a universal, privacy-conscious, local-first personal operating system that consolidates life management (Overview, Tasks, Projects, Habits, Finance, Vault, Analytics) into a single workspace. Success is a reliable, offline-capable daily driver that requires no account or internet connection.

## Positioning
A local-first personal OS that prioritizes data ownership and privacy by design, operating entirely in the browser's IndexedDB with no cloud sync or AI dependencies through v1.0.

## Operating Context
Daily planning rituals, task execution, habit tracking, and personal organization. The product operates as a responsive PWA, accessible on desktop and mobile, with data persisting across sessions on a single device.

## Capabilities and Constraints
- **Capabilities:** Project and task management with progress tracking, habit scheduling (daily, weekdays, frequency) with streaks/heatmaps, command palette search, and versioned JSON backup/restore.
- **Constraints:** No cloud sync, no AI, no accounts, no multi-device real-time collab. Single-currency finance. Local-first IndexedDB persistence.
- **Undecided:** The exact visualization density for Analytics.

## Brand Commitments
- **Name:** LifeOS
- **Tagline:** One workspace. Every part of life.
- **Voice:** Factual, precise, and utility-focused. No fabricated metrics or testimonials.
- **Aesthetics:** Graphite-and-violet palette defined in `MASTER_SPEC.md` and implemented in `src/styles/globals.css`.

## Evidence on Hand
- **Code:** React 19 / Vite / Tailwind v4 codebase in `src/`.
- **Docs:** `MASTER_SPEC.md` v2.0, `DECISIONS.md`, `CHANGES.md`.
- **UI:** Responsive dark-mode shell with AppShell and CommandPalette.

## Product Principles
- **Local-first by default:** Storage is local; local writes never wait for network.
- **Privacy by design:** No personal data transmission; minimal data collection.
- **Coherent experience:** Unified navigation and interaction patterns across all modules.
- **User ownership:** Versioned, portable data backups.
- **Progressive complexity:** Useful core loop first, then expansion.

## Accessibility & Inclusion
- **Keyboard-first:** Full operation via Command Palette and focus-managed navigation.
- **Contrast:** WCAG AA compliance for the graphite-and-violet palette.
