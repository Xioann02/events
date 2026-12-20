# Cloudflare deployment

This application uses a single Cloudflare Worker for the Svelte site and its API:

- **Clerk** owns identities and sessions. The Worker verifies every API request with Clerk before it reads or writes data.
- **D1** stores the app's account record, website/dashboard state, and public RSVP responses. Migrations are in `migrations/`.
- **R2** stores private image objects. A record in `event_assets` is the source of truth for every R2 key.

There is intentionally one R2 bucket per environment, not one per account. Objects live under `accounts/{clerk_user_id}/events/{event_id}/…`; the Worker verifies ownership before serving or deleting them. This is operationally simpler, avoids bucket limits and per-bucket billing overhead, and keeps future lifecycle rules manageable. If an enterprise plan genuinely needs a dedicated bucket, add a tenant storage mapping and a separate Worker binding/API path rather than changing the default model.

## First deployment

1. Create a Clerk application and configure its allowed origin(s). Copy the publishable key, secret key, and—recommended—the JWT verification key.
2. Authenticate Wrangler (`npx wrangler login`) or set a scoped `CLOUDFLARE_API_TOKEN`.
3. Copy `.env.example` into an untracked local env file and set `CLOUDFLARE_ACCOUNT_ID`, `CF_APP_ORIGIN`, `CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`.
4. Run `npm run cf:setup -- --env staging` (or `production`). It creates/reuses the D1 database and R2 bucket, writes an ignored environment config, applies migrations, and stores Clerk server keys as Worker secrets.
5. In the Cloudflare build environment, set `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_CLOUDFLARE_API=true`. Do not add `CLERK_SECRET_KEY` to browser environment variables.
6. Build and deploy: `npm run build && npx wrangler deploy --config cloudflare/wrangler.production.toml`.

`--deploy` can be added to the setup command after `dist/` has been built. The generated `wrangler.<environment>.toml` contains only non-secret bindings and is ignored by Git.

For local Worker development, put `CLERK_SECRET_KEY` and optional `CLERK_JWT_KEY` in `cloudflare/.dev.vars`; it is ignored by Git. Build the frontend with the matching `VITE_CLERK_PUBLISHABLE_KEY`, then run `npm run cf:dev` after running the development setup command once.

## Data and access rules

- The frontend sends a Clerk session token on API requests. The Worker uses `@clerk/backend` to authenticate it.
- Event updates first check the D1 owner id, so an authenticated account cannot overwrite another account's event even if it guesses its id.
- R2 remains private. Image URLs use authenticated Worker routes and return `Cache-Control: private, no-store`.
- A published invitation is intentionally read-only and public at `/e/event-<event-id>`. Its API returns only website data, never dashboard or account data. RSVP writes go to their own D1 table and have a small per-IP rate guard.
- The current dashboard model is saved as bounded JSON to preserve the existing client data model while `events`, `rsvp_responses`, and `event_assets` remain relational. Before adding public guest photo uploads, protect the upload route with Turnstile and use a short-lived, event-scoped upload token; never expose the owner media API or R2 bucket directly.

Run `npx wrangler d1 migrations create DB <name> --config cloudflare/wrangler.production.toml` for every future schema change; never edit an already-applied migration.
