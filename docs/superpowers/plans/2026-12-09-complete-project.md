# Website Error Reporter Implementation Plan

> **For agentic workers:** Use executing-plans to implement this plan task by task.

**Goal:** Complete and run the local monitoring project in the folder selected by the user.

**Architecture:** Express serves a React build and JSON API. A bounded scheduler invokes a DNS-pinned public-network checker. A small SQL store persists monitors, check history and incidents in SQLite locally or PostgreSQL with DATABASE_URL.

**Tech Stack:** Node.js 24, Express 5, React, Vite, PostgreSQL/pg, built-in SQLite, ipaddr.js.

**Spec:** ../specs/2026-12-09-website-error-reporter.md

## Global constraints

- Work in D:/web error report; do not alter the old workspace.
- No external alert delivery or public deployment.
- No fake check data; all reported values come from recorded checks.
- Default listener is 127.0.0.1:3000.

## Review focus

- Private IPs, DNS rebinding and redirects must not bypass outbound request validation.
- Concurrent scheduler/manual checks must not duplicate active checks or alerts.
- Deleting a monitor during a check must not recreate its records.
- Paused websites must not be scheduled; failures must retain useful explanations.
- Empty data, errors, long URLs and small screens must remain usable.

## Tasks

- [x] 1. Checker and persistence. Create tests/checker.test.cjs and tests/store.test.cjs first; verify private IP rejection, bounded redirects, timeout and error classification, saved history and incident/recovery lifecycle. Implement backend/checker.cjs and backend/store.cjs. Run node --test tests/*.test.cjs.
- [x] 2. Monitoring service and API. Create tests/api.test.cjs and tests/service.test.cjs first for validation, CRUD, duplicate URLs, pause/resume, check concurrency, incident acknowledgement and CSV export. Implement backend/service.cjs, backend/app.cjs and server.cjs. Run the full test suite.
- [x] 3. React dashboard. Implement src/App.jsx, src/styles.css, src/main.jsx, index.html and vite.config.mjs. Include overview, searchable/filterable monitor list, add/edit workflow, inspect/history view, alerts, reports, and responsive empty/loading/error states. Build and inspect browser behavior on desktop/mobile.
- [x] 4. Packaging and handoff. Provide npm scripts, .env.example, .gitignore, README.md and Dockerfile. Run tests and build, review the complete project, address material findings, and leave the app running locally.

## Execution notes

Implementation is authorized by the user's instruction to complete the project. No additional design or process approval is required.

Research follow-up completed: reports/website-monitoring-and-ai-coding.md and docs/research-implementation.md record the sources, applied changes and verification limits.

