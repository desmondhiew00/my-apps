# track

Personal activity log PWA at https://track.desmondhiew.com. Spec: [PLAN.md](./PLAN.md).

One Cloudflare Worker serves the Vite/React SPA (static assets) and `/api/*` (Hono + D1).
Auth is passkey-only for a single user.

## How it fits together

- `shared/schema.ts` — row types, column lists and validators used by both sides.
- `src/lib/db.ts` — Dexie (IndexedDB). The UI reads only from here. All writes go through
  `save()`/`update()`, which stamp `updatedAt` and queue an outbox entry.
- `src/lib/sync.ts` — pushes the outbox to `POST /api/sync`, then pulls
  `GET /api/sync?since=<cursor>`; last-write-wins on `updatedAt`, deletes are tombstones.
  Runs after writes, on focus, on reconnect and every minute while visible.
- `worker/` — Hono API: `auth.ts` (passkeys, sessions), `sync.ts` (upsert + change feed).
  `seq` in D1 is the pull cursor.
- `migrations/` — D1 schema. Add a new numbered file; CI applies it before deploy.

Backups: Settings → Data exports JSON (full) / CSV (entries) and imports JSON. D1 also keeps
point-in-time history: `pnpm exec wrangler d1 time-travel restore track --timestamp=<unix>`.

## Local dev

```sh
cp .dev.vars.example .dev.vars          # RP_ID=localhost, SETUP_TOKEN=dev
pnpm db:migrate:local
pnpm dev                                # http://localhost:5173
```

First run: open http://localhost:5173/setup?token=dev and create a passkey.

```sh
pnpm test        # Worker integration tests (workerd + local D1)
pnpm typecheck   # run pnpm cf-typegen after editing wrangler.jsonc
pnpm lint        # from repo root
```

## Deploy

Manual: GitHub Actions → **Deploy track** → Run workflow (or `gh workflow run deploy-track.yml`).
It typechecks, tests, applies D1 migrations, builds and deploys.

## Passkey setup / recovery

`SETUP_TOKEN` is a Worker secret that allows enrolling a passkey without being signed in.

Secrets are write-only, so mint a fresh one each time (needs `wrangler login`):

```sh
T=$(openssl rand -hex 32) && echo "$T" | pnpm exec wrangler secret put SETUP_TOKEN && echo "https://track.desmondhiew.com/setup?token=$T"
```

Open the printed URL and create a passkey, then remove the token so it can't be reused:

```sh
pnpm exec wrangler secret delete SETUP_TOKEN
```

Same steps if every passkey is lost; your data is untouched. Add more passkeys from Settings
while signed in.
