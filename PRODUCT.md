# Website Error Reporter

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Existing Express/Node.js backend. React dashboard and PostgreSQL support follow the earlier project roadmap. SQLite is an implementation choice for immediate local operation without a database service.

## Product purpose

Monitor website availability, HTTP errors and response times; keep history and alert on problems.

## Users and operating context

The user is building this project locally on Windows. Assumption: a single operator manages monitored sites in the browser. Multi-user access and public hosting are undecided.

## Capabilities and constraints

Website CRUD, scheduled/manual checks, history, uptime, latency, in-app incident alerts and report exports. Public HTTP(S) targets only. Keep real results distinguishable from empty states. No external messages or invented metrics.
