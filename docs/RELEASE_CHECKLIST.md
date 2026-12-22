# LifeOS v0.9 Release Candidate Checklist

Feature development is frozen for v0.9. Use this checklist to verify a release candidate build before tagging `v1.0.0`.

## 1. Automated Verification Gates

Run `npm run verify` followed by both E2E suites:

- [ ] `npm run typecheck` passes with zero TypeScript errors (`strict: true`, no `any`).
- [ ] `npm run lint` passes with zero warnings and zero errors (`oxlint`).
- [ ] `npm run test` passes all unit and integration suites (including `large-workspace.test.ts` with 1,000+ linked records).
- [ ] `npm run build` succeeds with zero chunk-size warnings and generates `dist/sw.js` + `dist/manifest.webmanifest`.
- [ ] `npm run test:e2e` passes all smoke and beta-journey tests (`smoke.spec.ts`, `beta-journey.spec.ts`).
- [ ] `npm run test:e2e:prod` passes production PWA manifest, service worker activation, and offline deep-route reload checks (`pwa-production.spec.ts`).

## 2. Schema & Backup Stability

- [ ] Dexie schema remains at version `2` (13 tables) with no breaking index changes.
- [ ] Backup envelope format (`format: "lifeos-backup"`, `version: 1`) validates v0.5–v0.9 exports cleanly.
- [ ] Exporting from a populated workspace updates `lastBackupAt` and produces a parseable `.json` file.
- [ ] Restoring via **Replace** into a fresh browser restores all 13 tables and linked project references.
- [ ] Restoring via **Merge** twice is idempotent and creates zero duplicate rows.

## 3. Cross-Browser Manual Regression Matrix

Verify clean first load, task/project/finance/vault CRUD, backup export/restore, and mobile layout (`<= 390px` width) on:

- [ ] **Chrome** (desktop + Android)
- [ ] **Microsoft Edge** (desktop)
- [ ] **Firefox** (desktop)
- [ ] **Safari** (macOS + iOS, including Add to Home Screen)

## 4. PWA Install, Offline & Update Flow

- [ ] Install prompt / Add to Home Screen works with standalone dark canvas (`#151515`) and SVG app icon.
- [ ] Turning off network after first load still opens `/overview`, `/tasks`, `/projects`, `/habits`, `/finance`, `/vault`, `/analytics`, and `/settings`.
- [ ] Deploying a new build updates the service worker cleanly without stale chunk crashes (error boundary offers reload fallback if an old tab stays open across deploys).

## 5. Production Static Hosting & Security

- [ ] Hosted over HTTPS on static hosting (`vercel.json`, `netlify.toml`, or Cloudflare Pages via `public/_redirects`).
- [ ] Direct navigation to deep routes (e.g., `/tasks`, `/finance`, `/settings`) returns HTTP `200` with `/index.html`.
- [ ] Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`) are active.
- [ ] `sw.js` and `manifest.webmanifest` are served with `Cache-Control: no-cache`, while `/assets/*` are cached immutably.

## 6. Release Packaging (`v1.0.0`)

- [ ] `package.json`, `README.md`, `ROADMAP.md`, and `CHANGES.md` match the release version.
- [ ] GitHub release notes include browser support boundaries, local-first storage notice, and issue-reporting instructions.
- [ ] Tag `v1.0.0` on `main` after all checks pass.
