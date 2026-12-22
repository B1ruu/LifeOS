# LifeOS roadmap to public v1.0

The Finance, Vault, and Analytics modules and routes are now present. The remaining work should focus on proving the whole product is safe and usable with real data. LifeOS v1.0 remains local-first and single-device; cloud sync is outside the current specification.

| Version | Status | Focus | Exit criteria |
| --- | --- | --- | --- |
| **v0.6 — Stabilization** | Done | Fix defects across the daily loop and Release 2 modules. Exercise create, edit, archive, restore, delete, and project linking. Add browser-level smoke coverage for the main journeys. | Typecheck, lint, tests, and build pass; no known data-loss or blocking workflow bugs. |
| **v0.7 — Data safety and accessibility** | Done | Test backup and restore on realistic data, including old backups, invalid files, and interrupted writes. Check keyboard use, screen-reader labels, contrast, and mobile layouts. Verify offline behavior and database migration paths in supported browsers. | Backup/restore and upgrades preserve data; main flows work without a mouse and on narrow screens. |
| **v0.8 — Private beta** | Next | Give a small group the app and realistic tasks. Improve confusing flows, loading/empty/error states, import guidance, and storage messaging. Write a clear privacy and backup guide. | Beta feedback has no unresolved severe issues; users can set up, use, and recover their workspace without help. |
| **v0.9 — Release candidate** | Planned | Freeze features. Run regression checks on Chrome, Edge, Firefox, and Safari; check larger workspaces, PWA install/update, dependency health, and production hosting. Prepare release notes and migration guidance. | A clean release build passes the release checklist; schema and backup formats are stable. |
| **v1.0 — Public release** | Planned | Publish the app and source, tag the release, document browser support and limitations, and provide a clear issue-reporting path. | A new user can understand local storage, start using all modules, and export/restore their data. |

## Priority order

1. **Prove data safety first:** test restore and migrations against real-sized workspaces. Make backup guidance visible because browser data can be cleared.
2. **Verify every route and workflow in the browser:** unit tests are useful, but public readiness also needs end-to-end checks for the actual UI.
3. **Do a focused beta before feature freeze:** fix the friction people encounter instead of adding new modules.
4. **Ship v1.0 with clear boundaries:** no account or cloud sync; users manage their own backups and data remains on their device.
