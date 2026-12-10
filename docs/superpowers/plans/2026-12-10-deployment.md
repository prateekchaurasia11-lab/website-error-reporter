# Hosted deployment

The user requested completion and deployment and selected an always-on Render deployment. Do not create paid resources until the exact plan/cost is approved. Render account connection is pending. No PostgreSQL credentials or .env currently exist in this workspace; preserve existing local SQLite data.

Implementation: keep the Express/React application and single-process scheduler. Add HTTP Basic owner authentication for the HTTPS-hosted application, a database readiness endpoint, and production configuration checks. Use managed PostgreSQL for durable hosted storage. Platform-provided RENDER_EXTERNAL_URL supplies the default allowed origin; APP_ORIGIN overrides it for a custom domain. No framework replacement or external alert integration.

- [ ] Write/run failing production/authentication/readiness tests.
- [ ] Implement configuration/auth/readiness and validate the existing local workflow.
- [ ] Prepare Render Blueprint, deployment instructions and source archive without secrets or local data.
- [ ] Verify tests/build/format and PostgreSQL if a connection becomes available.
- [ ] Confirm account connection and exact recurring cost, deploy and verify the HTTPS URL.
