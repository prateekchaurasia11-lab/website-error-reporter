# Render deployment

The current manifest selects a free demo web service and free PostgreSQL in Singapore. Render deployed these resources on 2026-12-10 after approval. Public URL: https://website-error-reporter-9aoz.onrender.com. Health endpoint returned HTTP 200 after a PostgreSQL query; unauthenticated dashboard and API returned HTTP 401. No paid resources are authorized. The service sleeps after 15 minutes without inbound traffic, pausing monitoring; the free database expires after 30 days.

Free database storage is fixed at 1 GB; diskSizeGB must be omitted for this plan. PostgreSQL transaction-level advisory locks serialize checks for each website across overlapping deployment processes; result writes commit on the same connection that owns the lock. The scheduler rechecks the due time after acquiring it. This prevents ordinary rolling redeploys from duplicating due checks. Authenticated static responses are private and not stored by shared caches.

## Prepared files

- `render.yaml` describes the web service, private database connection, build/start commands and database readiness check.
- `backend/config.cjs` rejects production startup without durable PostgreSQL storage, an HTTPS origin and strong owner credentials.
- Owner authentication protects HTML, assets, APIs and CSV exports. The browser displays its native sign-in prompt. The configured username is `owner`; Render generates the random `APP_PASSWORD`. Retrieve it privately from the service's environment settings, rather than posting it in chat.
- `/healthz` is intentionally unauthenticated and returns only `ok`/`unavailable`. It executes a database query so failed storage does not report ready.
- `APP_ORIGIN` can override Render's automatic `RENDER_EXTERNAL_URL` when adding a custom domain. Keep the exact HTTPS origin, with no path.

## Deployment sequence

1. Connect the Render integration and confirm the target account/workspace.
2. Provide the source through an authorized Git repository. The prepared source archive omits `.env`, local databases, installed dependencies, generated builds and research scratch notes. No private local monitoring data is uploaded automatically.
3. Validate/sync `render.yaml`; inspect the concrete recurring price before approving paid resource creation. If names already exist, inspect those resources instead of overwriting them.
4. Render injects `DATABASE_URL` from its managed database over the private network. PostgreSQL's public IP allowlist is empty. Application startup creates its own tables and indexes.
5. Render builds the frontend and starts the backend. The service listens on the platform's `PORT` at `0.0.0.0`. Wait for `/healthz` to return HTTP 200 before calling deployment successful.
6. Verify HTTPS: dashboard without credentials returns 401; authorized access works; `/api/health` reports PostgreSQL. Add an isolated test monitor and check that its history/incidents persist after restart, then remove that test monitor.
7. Share the verified deployment URL and tell the user how to retrieve the owner credentials privately. Keep one application instance; multiple independent schedulers are not supported.

## Existing data and limits

The local SQLite file stays in `data/` and is excluded from source archives. A hosted PostgreSQL database starts separately. Existing records require an explicit migration if desired; switching connection URLs does not migrate them. Do not expose the local database server publicly or overwrite existing schemas.

Managed hosting provides TLS and process supervision. A provider's free web tier sleeps when idle and does not provide reliable continuous monitoring; its free database also has expiry/retention limits. This manifest now selects free plans following the user's updated preference. No paid resources have been created merely by saving it.

## PostgreSQL integration verification

`tests/postgres.integration.test.cjs` is opt-in. Set `TEST_DATABASE_URL` to an authorized test database, then run `node --test tests/postgres.integration.test.cjs`. It creates a uniquely named temporary schema, checks persistence, cross-connection advisory locking/commit visibility and incident recovery, then removes only that schema. It does not use `DATABASE_URL` automatically and is skipped when no test connection is supplied. Do not claim PostgreSQL has been verified from a skipped test.

## Sources

[Render Blueprint reference](https://render.com/docs/blueprint-spec), [compute plan IDs](https://render.com/docs/compute-plans), [built-in environment variables](https://render.com/docs/environment-variables), [pricing](https://render.com/pricing), [free-tier limitations](https://render.com/docs/free).
