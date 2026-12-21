# my-apps

pnpm workspace with my personal apps, each deployed as its own Cloudflare Worker.

| App | Path | URL |
| --- | --- | --- |
| Personal site | `apps/web` | https://desmondhiew.com |

```sh
pnpm install                 # all apps
pnpm --filter my-web dev     # run one app
pnpm lint                    # biome, whole repo
```

CI: one workflow per app in `.github/workflows/`, triggered only by changes under that app's path.
