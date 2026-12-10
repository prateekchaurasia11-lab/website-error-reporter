# Website Error Reporter

The user has asked to complete the existing project directly in D:/web error report, ending the interactive training workflow. Preserve the existing Node/Express project and use React for its dashboard.

Build a local, single-user monitoring application: add/edit/delete/pause websites, run checks manually or on a schedule, retain check history, show latency and uptime, open outage/slow-response incidents and resolve them on recovery, acknowledge alerts, filter monitors, and export reports. Show empty states rather than invented monitoring results. Include accessible keyboard controls and responsive layouts.

Use PostgreSQL when DATABASE_URL is configured; otherwise use Node's built-in SQLite for a zero-service local startup. Bind to loopback. Requests must reject private/reserved IPs and revalidate redirects, pin DNS resolution, limit concurrency, retry transient failures, and time out. Do not send emails or messages to third parties. Alerts are stored and shown within the application.

Design decision made for this implementation: a daylight-friendly monitoring console with a cool light canvas, ink navigation, restrained blue actions, and semantic green/amber/red states. The monitor list is the primary workspace; an inspect panel shows actual history and incident evidence.

The local app is the deliverable. Include container/deployment instructions and configuration, but do not claim public deployment or authentication. External hosting/account selection remains open. AI explanations and automatic remote fixes are later ideas, not part of the core app.
