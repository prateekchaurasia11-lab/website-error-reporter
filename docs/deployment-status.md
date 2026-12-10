# Deployment record — 2026-12-10

- Live URL: https://website-error-reporter-9aoz.onrender.com
- Service: srv-dcd8sd4ipgvc73an5jg0
- Database: dpg-dcd8s3sipgvc73an4k60-a
- Blueprint: exs-dcd8qhc9v7es739d5tt0
- Live deployment: dep-dcd8sdkipgvc73an5nhg
- Source commit: 18e4e9d5b71c6308dfab3737b9b69f2323e60570
- Both compute plans: free. No paid resources created for this project.
- Verified externally: /healthz 200 with database query; / and /api/monitors 401 without credentials.
- Runtime confirms PostgreSQL; database is private with an empty public IP allowlist.
- Owner username: owner. Retrieve APP_PASSWORD privately from Render service Environment settings.
- Free PostgreSQL expires 2027-01-09 at approximately 17:03 IST. Export or migrate data before expiry.
- Web service sleeps after 15 minutes without inbound traffic; checks pause while asleep.
- Local tests: 25 passed, 1 PostgreSQL integration test skipped; 2 browser tests passed; production build passed.
- Not verified on hosted service: authenticated dashboard workflow, check persistence across a restart, full opt-in PostgreSQL integration test. Health readiness alone does not verify those behaviors.
- Existing local SQLite data was not uploaded or migrated.
