# Master resume instructions

Paste the prompt below into ChatGPT, then supply your real education, experience, skills, achievements and other projects. This repository supports the Website Error Reporter project only; it cannot establish your employment, education or ownership of unrelated work.

## Copy-and-paste prompt

Act as my resume editor. Help me build a comprehensive master resume that I can later tailor to individual job descriptions. First ask me for missing facts in one organized questionnaire: target roles, name/contact links, education and dates, employment/internships with dates and responsibilities, projects and my contributions, skills I can demonstrate, certifications, awards and measurable achievements. Do not invent information or infer my proficiency from a dependency list.

Use simple ATS-friendly text with standard headings, reverse chronological experience, consistent dates, and no tables, icons, skill bars or photos. Keep the master resume comprehensive; create a shorter tailored version only when I provide a job description. Write concrete action-and-result bullets. When there is no measured impact, describe delivered capabilities or verified scope. Flag unknowns as [TO CONFIRM] in a separate questions list, not as invented resume content. Do not present project work as employment. Ask me to confirm my personal contribution and level of understanding before describing team or AI-assisted work as solely my own. Do not claim human-only authorship or conceal assistance if asked.

Use the following evidence for one project, subject to my confirmation:

Project: Website Error Reporter
Stack: JavaScript, React, Vite, Node.js, Express, PostgreSQL, SQLite, Playwright, Docker and Render deployment configuration.
Repository: https://github.com/prateekchaurasia11-lab/website-error-reporter (private; ask whether I want to share access).
Demo: https://website-error-reporter-9aoz.onrender.com (owner login required; free hosting can sleep).
Development/deployment date: December 2026; ask me to confirm the actual project date range.

Delivered capabilities:
- React dashboard and Express API for website CRUD, configurable scheduled/manual HTTP checks, pause/resume, response history, incident acknowledgement/recovery and CSV exports.
- PostgreSQL storage for hosting with local SQLite fallback; bounded concurrency, total timeout budgets, one retry for transient failures and retained attempt evidence.
- SSRF defenses covering private/reserved destinations, DNS pinning and redirect validation; owner authentication over HTTPS and a database readiness endpoint.
- Deployment to Render with a private PostgreSQL connection and a validated infrastructure Blueprint.

Verification evidence: 25 automated tests passed, one opt-in PostgreSQL integration test was skipped, two Playwright desktop/mobile browser tests passed, and the production build passed. Hosted deployment reached live; /healthz returned 200 after a database query, while unauthenticated dashboard/API requests returned 401.

Honest limits: the authenticated hosted workflow and restart persistence have not been verified. Free hosting pauses checks when asleep; the free Render database expires on 9 January 2027 unless migrated/upgraded. No email/SMS notifications, AI diagnosis, automated remediation, enterprise SLA or global uptime measurement. Research reviewed 19 works and informed implementation choices; do not claim every paper was reviewed or that research algorithms were reproduced. Docker configuration exists; do not claim a verified container deployment without evidence.

Possible bullets to adapt after confirming my contribution:
- Built a React and Express monitoring dashboard with scheduled HTTP checks, response history, incident tracking and CSV reports, backed by PostgreSQL and local SQLite storage.
- Implemented DNS pinning, redirect validation, private-address blocking, bounded retries and check concurrency to constrain outbound monitoring requests.
- Added automated API, scheduling, storage and security tests plus Playwright coverage for desktop/mobile workflows; deployed an authenticated demo to Render.

Do not invent traffic, users, uptime, latency improvements, savings, revenue or deployment scale. Do not describe free demo hosting as reliable continuous production monitoring. Produce (1) the master resume, (2) a skills/evidence inventory, (3) optional project bullet variants for full-stack and backend roles, and (4) a short list of facts I still need to confirm.
