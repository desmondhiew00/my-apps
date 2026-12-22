# Build: Personal Activity Log PWA ("track")

## Goal
Personal PWA to log what I did each day (workout, guitar, etc.) with duration, see it on
a calendar, and see total time per activity. Single user (me), used on iPhone/Android and
Mac. Logging must take under 5 seconds. Must work offline.

This is a LOG, not a to-do app: no checkboxes, no "missed" states, no reminders. Wins only:
a day where every scheduled activity was logged is marked achieved; other days look normal.

Lives at `https://track.desmondhiew.com`, in the `my-apps` monorepo (`apps/track`).

## Repo (monorepo)
- `desmondhiew00/my-web` converted in place to a pnpm workspace, then renamed to
  `desmondhiew00/my-apps` (after phase 0 verified, with my OK).
- `apps/web` — existing Astro site (Worker `my-web`, domain `desmondhiew.com`), unchanged behavior.
- `apps/track` — this app (Worker `track`).
- Later (not now): `apps/launcher` (`app.desmondhiew.com`, icon grid of apps), `packages/auth`
  (shared passkey auth). No shared `packages/*` until app #2 exists.
- Root: pnpm workspaces only (no Turborepo/Nx), one Biome config, Husky pre-commit,
  pnpm 11, Node 22.
- CD: one GitHub Actions workflow per app, **manual only** (`workflow_dispatch`, no deploy on
  push): test → build → D1 migrations → `wrangler deploy`. Secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (already set).
  Failing tests block deploy.

## Tech stack (apps/track)
- Vite + React 19 + TypeScript SPA
- TanStack Router (file-based routes: `/today`, `/calendar`, `/stats`, `/settings`, `/setup`)
- Tailwind CSS 4
- `vite-plugin-pwa` (installable, offline app shell, "new version — reload" prompt);
  service worker must not cache `/api/*`
- Dexie + `dexie-react-hooks` (`useLiveQuery`) — local IndexedDB, UI reads only from it
- date-fns
- Worker: Hono for `/api/*`, `@simplewebauthn/server`, Cloudflare D1
- One Worker serves static assets + API, wired with `@cloudflare/vite-plugin`
  (`pnpm dev` = UI + Worker + local D1)
- Custom domain in `wrangler.jsonc`: `routes: [{ pattern: "track.desmondhiew.com", custom_domain: true }]`
- No other heavy libs. Ask before adding big ones. No recharts (hand-rolled SVG).
- English only, no i18n.

## Auth
- Single user. No registration.
- **Setup / recovery**: Worker secret `SETUP_TOKEN`. Visiting `/setup?token=…` allows enrolling
  a passkey. Lost all passkeys → `wrangler secret put SETUP_TOKEN` (new value) → re-enroll.
  Data untouched (fixed user).
- **Multiple passkeys** (iPhone/Mac via iCloud Keychain, Android via Google PM, etc.),
  list/rename/remove in settings. Can't remove the last one.
- **RP ID = `desmondhiew.com`** (enables future SSO across subdomains). Origin
  `https://track.desmondhiew.com`. Local dev: RP ID `localhost`.
- **Session**: random id in HttpOnly, Secure, SameSite=Lax cookie, scoped to
  `track.desmondhiew.com` for now (widen to `.desmondhiew.com` when shared auth lands).
  Stored in D1. ~1 year sliding expiry (renewed on use).
- Settings: "Sign out", "Sign out all devices" (delete all sessions).
- Offline use does not need a session; sync waits until online + signed in.

## Data model

All synced rows: `id` (client-generated UUID), `updatedAt` (ms epoch), `deleted` (0/1
tombstone). Same shape in Dexie and D1.

```
groups
  id, name, emoji, order, archived, deleted, createdAt, updatedAt

presets
  id, groupId, name, color (hex), icon (emoji), defaultMin,
  days (number[] 0=Sun..6=Sat, like iPhone alarm "Repeat"; JSON in D1),
  note?                // markdown template (e.g. workout checklist), copied into new entries
  order, archived, deleted, createdAt, updatedAt

entries
  id, presetId,
  name, color          // copied from preset so history survives rename
  date                 // "YYYY-MM-DD" in device LOCAL timezone
  minutes,
  note?                // markdown; starts as copy of preset.note, ticks saved here
  deleted, createdAt, updatedAt
  // no groupId: group derived via preset, so moving a preset moves its entries
```

Auth tables (D1 only, never synced to client): `passkeys` (credential id, public key,
counter, transports, name, createdAt, lastUsedAt), `sessions` (id, createdAt, expiresAt).

Indexes: entries by `date`, by `presetId`; presets by `groupId`; all by `updatedAt` (pull).

## Sync (offline-first)
- UI reads/writes Dexie only. Every write: apply locally + append to outbox.
- **Push**: right after each write if online → `POST /api/sync` with outbox rows → server
  upserts with last-write-wins on `updatedAt` → clear sent outbox rows.
- **Pull**: on app open/focus (`visibilitychange`), on `online`, every ~60s while visible →
  `GET /api/sync?since=<cursor>` returns changed rows incl. tombstones → merge LWW.
- Cursor = server time stored per device.
- Status dot (header/settings): synced / pending N / offline / signed-out.
- Session expired: keep local data, keep logging, show "Sign in to sync" banner.
- Explicit sign-out: wipe local Dexie; warn first if outbox has unsynced changes.
- Merge/outbox logic = pure functions, unit tested.

## Groups
- Each group has its own presets. CRUD: create, rename, emoji, reorder.
- **Archive**: hidden, history kept. **Delete**: cascade tombstones group + presets + entries,
  confirm by typing group name. Can't delete the last group.
- **Active group** switcher in header, last one remembered per device (localStorage).
  Today/Presets scoped to active group; Calendar/Stats also offer "All groups".
- Presets can be moved to another group (entries follow).

## Notes (markdown + checklists)
- Preset `note` = reusable markdown template (e.g. workout routine with `- [ ]` items).
- Logging copies the template into the entry; ticks are saved on the entry, so history shows
  what was done that day. Template edits affect only future entries. Unticked ≠ missed.
- Editor (same for preset template and entry): **View/Edit toggle**.
  - View: rendered markdown via `marked`; raw HTML disabled/escaped (no DOMPurify needed);
    checkboxes tappable → flips `[ ]`↔`[x]` in source, auto-saves.
  - Edit: plain auto-grow monospace textarea + small toolbar (checkbox, heading, list).
  - Lazy-loaded so Today stays fast.
  - Supported: headings, lists, checklists, bold/italic, links. No images/attachments.
- Server caps note size (~20KB).
- Calendar/Stats ignore notes. CSV export includes note column.

## Screens (mobile-first, bottom tab bar; sidebar on wide screens)

Visual style: native-app feel, iOS-like (system font, grouped list cells, bottom sheets),
iOS system blue accent. Dark mode follows system.

### 1. Today (default)
- Header: group switcher, today's date, total minutes logged today, sync dot
- "Today's activities": active group's presets whose `days` include today, as large tappable
  cards. Tap = open Add sheet prefilled. Small "logged Xm" badge if already logged today.
- List of today's entries (name, minutes, checklist badge "3/5" if note has items). New entries
  start with all template checkboxes cleared.
  Tap → **entry detail**: checklist/note on top (tap to tick), duration/date/edit below.
  Swipe or button to delete.
- Floating **+** button → Add sheet

### 2. Add / Edit entry (bottom sheet)
- Step 1: pick a preset (active group's non-archived presets, today's first)
- Step 2: duration: prefilled `defaultMin`, chips 10/15/20/30/45/60/90, +5/−5, manual input
- Note: collapsed "Checklist (N)" row showing preset template (ignorable; expand to edit).
  Save copies it into the entry. Date defaults to today, changeable.
- Save closes sheet. Instant (local write), works offline.

### 3. Calendar
- Month view, swipe or arrows. Day cells show colored dots per activity.
- Tap a day → that day's entries with add/edit/delete.
- Filter: one activity → intensity heatmap. Scope: active group or "All groups".

### 4. Stats
- Period: This week / This month / This year / All time. Scope: active group or all.
- Card per activity: total ("12h 30m"), days logged, average per logged day.
- Hand-rolled SVG bar chart: minutes per week, last 12 weeks, selected activity; tap bar for value.
- Aggregates computed client-side from Dexie.

### 5. Settings
- Groups management (see Groups)
- Presets: list per group, reorder (up/down or drag), archive, delete (confirm), move to group.
  Edit: name, emoji, color (8–10 swatches), default minutes, note template (markdown), weekday toggles Mon–Sun styled
  like iPhone alarm repeat, shortcuts "Every day" / "Weekdays" / "Weekends".
- Passkeys: list, add, rename, remove
- Export JSON (groups, presets, entries) + CSV (entries), generated client-side, works offline
- Import JSON (upsert by id via the sync path, safe to repeat)
- Sign out / Sign out all devices

## Seed data (on first setup, if no groups)
- Group "Personal" 🏠:
  - Workout 🏋️ — 50 min — Mon, Tue, Thu, Fri
  - Guitar 🎸 — 30 min — every day
  - Desk mobility 🧘 — 8 min — every day
  - Walk 🚶 — 20 min — no days (manual only)
- Group "Work" 💼: empty

## Backup
- Export/Import JSON as above.
- D1 Time Travel for point-in-time restore (`wrangler d1 time-travel restore`).
- No scheduled backups (add cron → R2 if ever needed).

## Requirements
- PWA: manifest, placeholder icons, installable iOS/Android/Mac, `display: standalone`,
  theme color, offline after first load, update prompt
- Respect iOS safe areas; touch targets ≥ 44px; no unnecessary animations
- All dates local timezone; week starts Monday
- Loading and empty states for each screen
- No analytics, no tracking

## Tests
- Vitest unit: date helpers, aggregates, LWW merge / outbox.
- Worker integration (`@cloudflare/vitest-pool-workers`): sync endpoint against local D1,
  setup-token gate, session cookie auth. WebAuthn verify not tested (library); flow checked
  manually on a real phone.
- Run in CI before deploy.

## Work plan
0. **Monorepo**: move my-web into `apps/web`, root workspace + Biome + Husky, per-app
   manual deploy workflow. Verify my-web build/deploy unchanged. Then rename repo to `my-apps`. **STOP.**
1. **Track scaffold + auth**: Vite/React/Router/Tailwind/PWA, Worker + Hono + D1 schema &
   migrations, setup-token enrollment, passkey login, sessions, passkey list. Deploy to
   `track.desmondhiew.com` early to test passkeys on a real phone. **STOP.**
2. Local DB + sync: Dexie schema, outbox, push/pull LWW, tombstones, status dot, seed.
3. Groups + Presets: CRUD, archive/delete, reorder, move preset, group switcher.
4. Today + Add/Edit sheet
5. Calendar (incl. "All groups")
6. Stats (SVG chart)
7. Export/Import, PWA polish, README

After each phase: run build + tests, summarize changes and manual steps. Phases 2–7 report
and continue unless blocked. Ask before big decisions not covered here.

## Implementation notes (deviations)
- `@cloudflare/vite-plugin` pinned to v1: v2 requires the new `cloudflare.config.ts` + `cf`
  CLI; v1 keeps `wrangler.jsonc` as the single config for deploy, D1 migrations and tests.
- Ordering field is `sort` (not `order`, a SQL keyword).
- Notes are stored as `""` when empty (not optional) so rows are uniform in D1 and Dexie.
- Seed rows use fixed ids and `updatedAt=1` so devices seeding concurrently converge.
- Reorder is up/down buttons (no drag). Delete entry is in the entry page (no swipe).
