# Deploying PhaserKit to Vercel

PhaserKit is a pnpm monorepo of **static Vite + React apps**. Nothing needs a server, API key or environment variable. Each app is deployed as its **own Vercel project** from the same GitHub repository.

> Status: **deployed to production on Vercel** (Nov 26, 2026): [phaserkit-docs.vercel.app](https://phaserkit-docs.vercel.app), [elemental-escape-flame.vercel.app](https://elemental-escape-flame.vercel.app), [graveyard-dash-delta.vercel.app](https://graveyard-dash-delta.vercel.app). The projects are not yet connected to GitHub (Vercel's GitHub app could not see the repo), so pushes do not redeploy; connect the repo under Project → Settings → Git, or redeploy with the CLI.

## What to deploy

| Vercel project | Root Directory | What it is | Config |
|---|---|---|---|
| `phaserkit-docs` | `playground` | Interactive documentation + Component Playground | `playground/vercel.json` |
| `elemental-escape` | `apps/puzzle-game` | Turn-based grid puzzle game | `apps/puzzle-game/vercel.json` |
| `graveyard-dash` | `apps/platformer` | Real-time physics platformer | `apps/platformer/vercel.json` |

`examples/react-example` can be deployed the same way (Root Directory `examples/react-example`, same settings) but has no `vercel.json` yet.

The repo root is **not** a deployable app (there is no root framework); always set a Root Directory.

## One-time setup

1. Sign in at vercel.com and connect your GitHub account (Account Settings → Git).
2. **Add New → Project**, import the PhaserKit repository (`divyanshu-patil/Kiro-Phaserkit` at the time of writing).
3. Before the first deploy, set for each project:
   - **Root Directory**: from the table above. Keep **"Include source files outside of the Root Directory in the Build Step"** enabled (the default); the apps import workspace packages (`phaserkit`, `@phaserkit/react`) from `packages/`.
   - **Framework Preset**: Vite (also set by `vercel.json`).
   - **Install Command**: `cd ../.. && pnpm install --frozen-lockfile` (in `vercel.json`; installs the whole workspace from the repo root where `pnpm-lock.yaml` lives). For the docs project in `playground/` the same command applies.
   - **Build Command**: from `vercel.json`; it builds `@phaserkit/react` first (its `dist/` is not committed), then the app.
   - **Output Directory**: `dist`.
   - **Node.js version**: 20.x or newer (see `.kiro/steering/tech.md`).
4. **Environment variables**: none are required. Do not add any; the repo uses no API keys or backend.
5. Deploy. Repeat for the other two projects.

## Command line alternative (when you decide to deploy)

```bash
npm i -g vercel          # CLI
vercel login
cd apps/puzzle-game && vercel link   # choose/create the project, confirm Root Directory
vercel --prod            # only when you intentionally want to deploy
```

Run `vercel link` inside each app folder so each folder maps to its own project.

## Verify locally first

```bash
pnpm install --frozen-lockfile
pnpm --filter puzzle-game build && pnpm --filter puzzle-game preview
pnpm --filter platformer build  && pnpm --filter platformer preview
pnpm --filter @phaserkit/playground build && pnpm --filter @phaserkit/playground preview
```

Open the preview URL, play a level, and check the browser console for errors.

## Why these settings

- **SPA rewrite**: the apps are single-page apps; the catch-all rewrite sends every path to `index.html`.
- **Asset caching**: Vite emits content-hashed files in `/assets`, so they are cached as immutable.
- **Static assets and audio**: sprite sheets and sound files are imported with `new URL(..., import.meta.url)` and are emitted by Vite into `/assets`; audio is synthesised in the browser by Web Audio or loaded from the bundled `.ogg` files, so no extra hosting is needed.
- **Browser-only APIs**: Phaser and Web Audio run only in the browser. These are plain client-side apps (no server rendering), so there is nothing to guard; audio starts after the first key press or click because browsers require a user gesture.
- **Large chunk warning**: Phaser makes the main bundle larger than 500 kB; this is expected and not a failure.

## Custom domains

Project → Settings → Domains → add your domain and follow the DNS instructions (CNAME to `cname.vercel-dns.com` or the A record Vercel shows). Add each project to its own subdomain, e.g. `docs.example.com`, `escape.example.com`, `dash.example.com`.

## Future deployments

Every push to the connected branch triggers a production deployment; pull requests get preview URLs. To limit rebuilds, set **Ignored Build Step** per project (for example `git diff --quiet HEAD^ HEAD -- ../../packages ./` style commands) so unrelated apps do not rebuild.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `ERR_PNPM_OUTDATED_LOCKFILE` | `pnpm-lock.yaml` not updated after editing a `package.json` | run `pnpm install` locally and commit the lockfile |
| `Cannot find module 'phaserkit'` / `@phaserkit/react` | Root Directory excludes workspace sources | enable "Include source files outside of the Root Directory" and use the root-level install command |
| 404 on refresh of a deep link | missing SPA rewrite | keep the `rewrites` entry in `vercel.json` |
| Blank page, console error about a missing asset | wrong Output Directory | must be `dist` |
| No sound | autoplay policy | audio begins after the first key press/click; this is expected |
| Build fails on TypeScript | type errors | run `npx tsc -b` and fix locally; builds use `vite build` which does not typecheck |
| Large bundle warning | Phaser size | informational only |
