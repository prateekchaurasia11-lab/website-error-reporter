# Hosted deployment plan — final status

The user approved free Render hosting after declining paid resources. Deployment reached live on 2026-12-10. Local data and credentials remain excluded from GitHub. See ../../deployment-status.md for the deployed commit, resource IDs, checks and limits.

- [x] Write and run production authentication and readiness regressions.
- [x] Implement production configuration, owner authentication and database readiness.
- [x] Prepare and validate the Render Blueprint and deployment instructions.
- [x] Verify local tests, build, formatting and desktop/mobile browser tests.
- [x] Connect GitHub and Render; obtain explicit approval of the reviewed free plan.
- [x] Deploy and verify HTTPS readiness and unauthenticated access restrictions.
- [ ] Run the opt-in PostgreSQL integration test against an authorized test database.
- [ ] Verify the authenticated hosted workflow and persistence across restart.

Free hosting pauses monitoring when asleep. Free PostgreSQL expires on 9 January 2027; migrate or export before expiry. Existing local SQLite records were not migrated. Remaining checks must not be represented as completed.
