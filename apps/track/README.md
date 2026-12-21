# track

Personal activity log PWA at https://track.desmondhiew.com. Spec: [PLAN.md](./PLAN.md).

One Cloudflare Worker serves the Vite/React SPA (static assets) and `/api/*` (Hono + D1).
Auth is passkey-only for a single user.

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

```sh
openssl rand -hex 32 | pnpm exec wrangler secret put SETUP_TOKEN
```

Then open `https://track.desmondhiew.com/setup?token=<token>` and create a passkey.
Same steps if every passkey is lost; your data is untouched. Add more passkeys from Settings
while signed in.
