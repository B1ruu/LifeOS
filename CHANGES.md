# Changes

## [0.5.0] - 2026-12-22
### Changed
- Refactored UI to sharp, high-density, hairline-ruled Retool-inspired workspace layout.
- Optimized bundle size by implementing route-level code-splitting using `React.lazy` and `Suspense`.
- Fixed Dexie database schema indexing for `recurringTemplates` to support `projectId` lookups.
- Corrected project deletion transaction handling in `deleteProject`.
