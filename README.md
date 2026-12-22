# my-apps

pnpm workspace with my personal apps, each deployed as its own Cloudflare Worker.

| App | Path | URL |
| --- | --- | --- |
| Personal site | `apps/web` | https://desmondhiew.com |
| Activity log | `apps/track` | https://track.desmondhiew.com |
| Tools (PWA: fretboard, …) | `apps/tools` | https://tools.desmondhiew.com |

```sh
pnpm install                 # all apps
pnpm --filter my-web dev     # run one app
pnpm lint                    # biome, whole repo
```

Deploy: one workflow per app in `.github/workflows/`, run manually (Actions → "Deploy <app>" → Run workflow, or `gh workflow run deploy-web.yml`).
