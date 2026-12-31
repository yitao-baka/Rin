# yitao.moe — Rin v1

The production Worker uses the official `openRin/rin-template` preset, pinned to the tested release in `package.json`. Run `bun install`, `bun test routes.test.js`, then `bun run build` here. With Wrangler signed in, `bun run deploy` applies migrations and deploys to the existing v1 resources. The **Rin v1** Actions workflow builds on push; use its manual deploy option for production. The custom domain is managed separately in Cloudflare. Do not enable a public setup route on a fresh database.

The root project is the retained v0.3.2 implementation, not the production frontend. Keep `rin-server`, its queue, `rin` D1, `rin-images` and its existing secrets intact. The v1 worker sends only legacy attachment and verification requests to that private service; it does not share the session cookie. Images and site data live in the new v1 bucket and database. Do not expose the original attachment prefix through a public media bucket. `routes.js` maps historic article IDs to their imported slugs.

Before an upgrade, back up D1 and media, test article links, comments, `/api/v1/health`, `/admin/`, and the download dialog. To roll back, reassign the custom domain to `rin-server` after reconciling new writes. The two databases are independent.
