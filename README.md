# CMS & Blog — Powered by FavCRM

Cadence sandboxed app (`@cadence/app-cms`) for editorial posts & pages, structured block editing, post categories, and custom post types & field schemas backed by FavCRM over OAuth 2.1 MCP (`blog:read`, `blog:write`).

## Scripts

- `bun install` — install local build & UI dependencies
- `bun run typecheck` — strict TypeScript validation across `src/`
- `bun run build` — build partitioned `runtime.js` + `client.js` + `cms.css` + `screens.json`
- `bun run verify` — offline integrity, provenance, lockfile, and CSP safety verification
- `bun run test` — run unit and screen bundle contract tests
- `bun run package` — verify and produce deterministic `dist/cms-<hash12>.zip`
- `bun run dev` — synthetic offline host preview on `http://localhost:3196/dev/preview/`
- `bun run dev:sandbox -- --dry-run` — build, package, and inspect sandbox sync payload for `demo-company`
