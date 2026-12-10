<div align="center">

# Website Error Reporter

**Know when a website fails, slows down, and recovers.**

![Project status](https://img.shields.io/badge/status-Working%20monitor-0891b2?style=flat-square)
![Technology](https://img.shields.io/badge/built_with-React%20%2B%20Express%20%2B%20SQL-334155?style=flat-square)

[Explore the code](https://github.com/prateekchaurasia11-lab/website-error-reporter) · [Future plans](#future-plans) · [About me](#about-me)

</div>

---

## About the project

A website monitoring app with scheduled HTTP checks, saved history, incident tracking, charts, and CSV exports. A React dashboard sits over an Express API and a single-process scheduler, with SQLite for local use and PostgreSQL for hosted deployments.

[Public demo](https://website-error-reporter-prateek.netlify.app) · [Deployment guide](docs/deployment.md) · [Research and rationale](reports/website-monitoring-and-ai-coding.md)

The public demo exposes only selected demo monitors and bounded unsaved checks. Owner records and saved changes require authentication.

## Monitoring flow

```mermaid
flowchart LR
    A[Monitor configuration] --> B[Scheduler]
    B --> C[Bounded HTTP check]
    C --> D[SQLite or PostgreSQL]
    D --> E[Dashboard and history]
    D --> F[Incident opened or resolved]
    E --> G[CSV export]
```

## Future plans

Proposed improvements:

- [ ] Add opt-in email or webhook notifications with delivery status and retry controls.
- [ ] Add maintenance windows and more configurable incident escalation.
- [ ] Improve longer-term reporting while keeping retention and metric definitions explicit.
- [ ] Evaluate browser-rendered checks as a separate, resource-bounded mode.
- [ ] Add distributed scheduling locks before supporting multiple app replicas.

## Long-term aim

Make website failures easier to notice, investigate, and explain using real observations and preserved history. Grow from a useful single-owner tool into a more dependable monitoring service without overstating what an HTTP check can prove.

## About me

I'm **Prateek Chaurasiya**, a B.Tech Information Technology student at **HBTU Kanpur** and a full-stack developer working with React, Next.js, REST APIs, Supabase, AWS, and practical AI workflows. I enjoy turning project ideas into useful web experiences and learning through implementation.

[GitHub](https://github.com/prateekchaurasia11-lab) · [Portfolio source](https://github.com/prateekchaurasia11-lab/portfolio) · [LinkedIn](https://www.linkedin.com/in/prateek-chaurasiya-5b113b20b)

---

## Usage and operations

A working local website monitoring app with a React dashboard, Express API, scheduled checks, saved results and incident alerts.

Public demo: https://website-error-reporter-prateek.netlify.app . The frontend runs on Netlify and proxies API requests to the existing Render service. Anonymous visitors can view the portfolio and Sourcewise demo monitors and run an unsaved website check. Saved changes and other owner records remain private; owner entry: https://website-error-reporter-prateek.netlify.app/admin .

## Run

Requires Node.js 24.13 or newer. From PowerShell:

```powershell
git clone https://github.com/prateekchaurasia11-lab/website-error-reporter.git
cd website-error-reporter
npm.cmd install
npm.cmd run build
npm.cmd start
```

Open **http://127.0.0.1:3000**. If the old tutorial server is running in another terminal, stop it with Ctrl+C first. Keep the server running for scheduled monitoring; checks resume when it restarts. Your data survives restarts in `data/reporter.db`.

## Features

- Add up to 100 public HTTP/HTTPS websites with configurable check interval, timeout and slow-response threshold.
- Run checks immediately, check all active sites, edit settings, pause/resume and delete monitors.
- View latest HTTP status, response time, success rate and history. No simulated check results.
- Open incidents on HTTP errors, DNS/TLS/network failures, timeouts and slow responses; close automatically when a check is normal again. Acknowledge incidents without closing them.
- Search/filter websites, inspect response-time charts, and download summary/history CSV files.
- Responsive dashboard with empty/loading/error states, keyboard navigation and a deletion confirmation.
- PostgreSQL support via DATABASE_URL; SQLite works immediately without installing a database service.

Alerts are in-app. Email, SMS, AI-generated analysis, automatic remote fixes and multi-user accounts are not included. The hosted app uses single-owner HTTP Basic authentication over HTTPS for private records and saved changes.

## What measurements mean

- Checks use GET and measure total time to response headers, including DNS/TLS, redirects and any retry delay; they do not render JavaScript or measure complete browser load time. Observations are from this server, not a global availability measurement.
- HTTP 200–399 is reachable/successful. A successful check above the configured latency threshold is marked slow and opens an incident.
- Success rate is the percentage of retained checks with UP or SLOW results, not a time-weighted SLA. The overview combines checks across websites; response average is the mean of per-website averages.
- Keep the latest 1,000 checks per site and the latest 200 resolved incidents. Active incidents are retained. The chart shows the latest 100 checks; the visible history table shows 20. CSV includes up to 1,000.
- The scheduler wakes every five seconds, executes at most four website checks concurrently, and retries transient failures or HTTP 5xx at most once with a 150 ms delay if there is time left. One configured timeout budget covers DNS, redirects, retry delay and both attempts. First-attempt evidence is saved even when a retry succeeds; expand the latest check's attempt details or export history to inspect it. Timed-out OS DNS lookups cannot be cancelled by Node, but late answers are ignored and never used for a request.
- Some websites reject automated requests with 403 even when they work in a browser. The app reports the actual HTTP response received.

## Configuration and PostgreSQL

Copy `.env.example` to `.env` to customize settings. `npm start` loads it automatically. Keep `.env` out of version control.

For PostgreSQL, create a database and set:

```dotenv
DATABASE_URL=postgresql://reporter:your-password@127.0.0.1:5432/reporter
```

Use an existing PostgreSQL installation/provider and URL-encode special characters in credentials. Tables and indexes are created automatically on startup. DATABASE_URL selects PostgreSQL; an invalid connection fails startup rather than silently switching storage. SSL behavior follows the connection URL and provider requirements. Switching databases does not migrate existing SQLite data. CSV exports are available for records.

SQLite uses the built-in Node module, which currently emits an experimental-feature notice on Node 24.13. No extra native database package is required.

## Development and verification

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:ui
npm.cmd run format:check
```

For live frontend editing, leave `npm start` running and run `npm.cmd run dev` in a second terminal. Open http://127.0.0.1:5173. Vite proxies `/api` to port 3000.

Tests exercise URL/network restrictions, redirect validation, retries/error classification, database persistence, outage/recovery lifecycle, API CRUD, concurrency, pause/resume and deletion during active checks.

The browser suite uses an isolated in-memory backend and controlled network outcomes; it never changes your workspace data. On Windows it uses installed Microsoft Edge. On other platforms install Chromium for Playwright first with `npx playwright install chromium`. The suite checks the actual React UI/API through the Vite development proxy, including outage/recovery, stale edits, downloads, deletion confirmation and desktop/mobile keyboard focus.

## Research and coding guidance

See [the research synthesis](reports/website-monitoring-and-ai-coding.md) for 19 research works, seven coding-agent projects and four monitoring comparators. This is a bounded review, not every paper. [The implementation record](docs/research-implementation.md) maps evidence to code and checks. `AGENTS.md` records focused contributor instructions while preserving your Preferred Repo Toolkit rule. External agent/monitoring projects were read as references, not installed or substituted into this project.

## Deployment

A Dockerfile is provided. With Docker installed:

```powershell
docker build -t website-error-reporter .
docker run --name website-reporter -e NODE_ENV=development -p 127.0.0.1:3000:3000 -v website-reporter-data:/app/data website-error-reporter
```

For PostgreSQL in a container, provide DATABASE_URL using your host/provider network settings. The app is a single-process scheduler; do not run multiple app replicas against one database without distributed scheduling locks.

The default app is for one local operator. Production startup requires `DATABASE_URL`, `APP_USERNAME`, `APP_PASSWORD` (at least 20 characters), and an HTTPS origin (`APP_ORIGIN` or Render's `RENDER_EXTERNAL_URL`). `PUBLIC_DEMO=1` enables anonymous viewing of only the two exact public URLs listed in `backend/public-demo.cjs`, plus bounded unsaved `/api/check` requests. Owner records for other URLs are excluded from public state, history, incidents, and CSV. `/admin` and every saved change still require owner authentication. Leaving public mode off preserves the private deployment behavior. `/healthz` remains public and tests database readiness. Set `APP_ORIGIN` to the exact Netlify origin; Render's canonical origin remains allowed independently. Free hosting sleeps when idle and its PostgreSQL expires on 9 January 2027.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Server/database mode |
| GET | `/api/state` | Dashboard data and running checks |
| GET / POST | `/api/monitors` | List/add websites |
| PATCH / DELETE | `/api/monitors/:id` | Edit/pause/delete |
| POST | `/api/monitors/:id/check` | Run a check and persist it |
| POST | `/api/monitors/check-all` | Queue checks for active websites |
| GET | `/api/monitors/:id/history` | Recent results |
| GET | `/api/incidents` | Incident list |
| POST | `/api/incidents/:id/acknowledge` | Mark an incident as seen |
| GET | `/api/reports.csv` | Website summary export |
| GET | `/api/monitors/:id/report.csv` | Website history export |
| POST | `/api/check` | Unsaved one-off URL check |

Example creation body:

```json
{"name":"My website","url":"https://example.com","intervalSeconds":60,"timeoutMs":10000,"slowMs":2000}
```

Public-network requests are restricted to standard HTTP/HTTPS ports, reject credentials/private/reserved IPs, pin DNS answers to the connection, validate every redirect, and use bounded timeouts/concurrency. No credentials or external alert services are needed.

DNS64/NAT64 networks are supported for the standard `64:ff9b::/96` translation prefix. The embedded IPv4 destination must pass the same public-address checks; translations to private, loopback, link-local or other reserved IPv4 addresses are blocked. The original validated DNS answers remain pinned to the connection. See the [IANA IPv6 registry](https://www.iana.org/assignments/iana-ipv6-special-registry/iana-ipv6-special-registry.xhtml) and [RFC 6052](https://www.rfc-editor.org/rfc/rfc6052.html).
