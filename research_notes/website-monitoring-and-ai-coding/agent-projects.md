# Coding-agent projects and repository instructions

## Which open-source projects offer useful, inspectable practices?

### Takeaway
The strongest material to reuse is the workflow: inspect nearby code, reproduce the problem, make a small change, run focused tests, and report evidence. These projects do not establish that code can be made to pass as human-authored; the useful target is ordinary, readable, maintainable code.

### Cited findings
- **Aider — high relevance, adopt its conventions plus feedback loop.** Its official conventions documentation describes keeping project preferences in a small Markdown file loaded read-only; configuration can load that file persistently. This supplies concrete library/style constraints without installing another agent. Its lint/test documentation describes automatic linting of edited files and explicit test commands whose failures are fed back into the edit loop. Automatic tests need configuration; they should not be assumed to run by default. These are documented capabilities, not independent proof of maintainability. — [Conventions](https://aider.chat/docs/usage/conventions.html), [Linting and testing](https://aider.chat/docs/usage/lint-test.html), [Options defaults](https://aider.chat/docs/config/options.html)
- **SWE-agent — high relevance for debugging, do not copy its benchmark prompt wholesale.** The checked default configuration instructs an agent to read relevant code, create and run a reproduction, edit source, rerun the reproduction, and consider edge cases. It also says not to change tests because benchmark tests were already supplied. That restriction belongs to this evaluation setup and conflicts with ordinary application TDD; retain the reproduction loop, not the test prohibition or its Python-specific commands. Its configuration docs show that tools and staged prompts are configurable. — [Actual default configuration](https://raw.githubusercontent.com/SWE-agent/SWE-agent/main/config/default.yaml), [Configuration documentation](https://github.com/SWE-agent/SWE-agent/blob/main/docs/config/config.md)
- **OpenHands — high relevance for React/API boundaries and concrete project commands.** The current main repository's AGENTS.md identifies it as the Agent Canvas React/TypeScript frontend. It assigns backend behavior and canonical API contracts to `software-agent-sdk` and says Canvas should consume those contracts rather than reimplement endpoints. It names lint/test/build commands and requires exact-pinned direct dependencies with package.json/package-lock.json updated together through npm. This is an unusually applicable example of specifying ownership boundaries. It describes OpenHands' own repository, not requirements to impose on this app. — [Current OpenHands instructions](https://github.com/OpenHands/OpenHands/blob/main/AGENTS.md)
- **OpenAI Codex — high relevance for minimal changes and proportionate verification.** Its inspectable default prompt asks for root-cause fixes, avoiding unnecessary complexity and unrelated fixes, consistency with existing style, and small focused edits. It starts verification close to the changed code and broadens checks afterward. It describes nested AGENTS.md scope and direct instructions taking precedence. These are harness instructions; they are not comparative evidence that the harness always follows them. Do not indiscriminately copy every rule (its comment prohibition, branch/commit policy, and tool syntax are environment-specific). — [Actual default instructions](https://raw.githubusercontent.com/openai/codex/main/codex-rs/protocol/src/prompts/base_instructions/default.md), [AGENTS discovery implementation](https://github.com/openai/codex/blob/main/codex-rs/core/src/agents_md.rs)
- **Gemini CLI — high relevance for a Node/React test discipline.** GEMINI.md lists its Node/TypeScript/React/Vitest stack and separate package checks. It recommends targeted commands while iterating, reserving heavy preflight checks for the end, and running memory/performance suites only for changes in those areas. It uses test helpers to stub and restore environment variables rather than leaking process.env mutation between tests. Adapt the isolation principle to Node's existing test runner here; do not add Vitest just to copy the example. Its Google copyright/header and CLA rules are upstream contribution rules, not this project's defaults. — [Actual Gemini repository instructions](https://raw.githubusercontent.com/google-gemini/gemini-cli/main/GEMINI.md)
- **Goose — high relevance for plain naming/comments; mixed suitability elsewhere.** The former block/goose URL redirects to `aaif-goose/goose`. Its instructions prefer clear names, comments about non-obvious reasons, no narration of obvious operations, no needless optional values, and useful rather than repetitive error context. Its Rust-specific advice to trust the type system should not be used to remove validation at JavaScript HTTP/SQL boundaries. Its instructions currently limit certain build/test commands to explicit user requests; that policy does not fit this app's required verification. Borrow selected ideas, not its entire AGENTS.md. — [Current Goose instructions](https://raw.githubusercontent.com/aaif-goose/goose/main/AGENTS.md)
- **Cline — medium relevance for keeping guidance focused and current.** Its Rules documentation describes persistent Markdown instructions, supported AGENTS.md files, references to existing code examples, concise rules, and removal of obsolete instructions. It supports path-conditioned rules to load frontend/backend/test guidance only when relevant. Treat its generic repository-pattern/dependency-injection examples as examples, not reasons to add abstraction layers here. Existing local AGENTS.md is sufficient for the proposed short guide; a new rule system is unnecessary. — [Official Rules documentation](https://docs.cline.bot/customization/cline-rules)
- **AGENTS.md format — high relevance as the common delivery format.** The official site defines a predictable Markdown home for setup, test, conventions, security, and other project guidance; it allows nested files and states that the nearest applicable file takes precedence. Its ecosystem listing is a compatibility claim by the format project, not evidence that all tools load every scope identically. Check the actual selected agent's behavior. — [AGENTS.md official format](https://agents.md/)

### Inferences
- Priority order for this project: (1) executable regression evidence from SWE-agent/Aider; (2) minimal consistent edits from Codex; (3) clear names and useful comments from Goose; (4) explicit frontend/backend/storage ownership from OpenHands; (5) test isolation and targeted checks from Gemini; (6) short maintained instructions from Cline/AGENTS.md.
- These are patterns to apply within the existing Codex setup. Reading them does not add an approved repository, install an application, configure an API, or authorize a replacement service.
- Choose behavior that a maintainer can review: familiar names such as `checkWebsite`, `nextCheckAt`, and `consecutiveFailures`; narrow functions with observable inputs/results; comments explaining a redirect limit or atomic database update. Avoid demands to “look human,” random stylistic variation, detector evasion, or provenance claims.

### Gaps
- None of these documentation pages independently establishes long-term maintainability or identifies which source code was human-authored. No such attribution was attempted.
- These are live main/master sources checked on 2026-12-09, not immutable commit snapshots. Pin the relevant source commit if copying actual upstream code later.
- No agent was installed or benchmarked locally. Tavily CLI authentication had failed with 401 invalid_grant in the parent task, so web reads were used without changing login/setup.

## Does research support adding more repository instructions?

### Takeaway
Evidence is mixed across settings and metrics. A short file carrying unusual project constraints is defensible; a large autogenerated repository overview or mandatory ceremony is not a proven quality improvement.

### Cited findings
- Gloaguen et al., **Evaluating AGENTS.md**, version 3 (2026-09-29), reports no significant general task-success improvement in its SWE-bench/CTXbench settings. Automatically generated context files increased mean cost 20% and 23% in the two benchmark sets. Developer-provided files gained 2.4% on average versus no context (p=21%, not statistically significant), but outperformed generated files. Agents generally followed the instructions and performed more exploration/testing. CTXbench has 138 Python tasks from 12 repositories. The authors explicitly limit conclusions to task resolution, with security and efficiency quality metrics left for further work. — [Paper, results and limitations](https://arxiv.org/html/2602.11988v3)
- Lulla et al., **On the Impact of AGENTS.md Files on the Efficiency of AI Coding Agents**, version 2 (2026-03-30), studied 124 PR tasks from 10 repositories. The abstract reports a 28.64% lower median runtime and 16.58% lower output-token consumption, with comparable task-completion behavior. This concerns operational efficiency in its sample; it does not show that arbitrary rules improve maintainability. — [Primary abstract](https://arxiv.org/abs/2601.20404), [Full paper](https://arxiv.org/html/2601.20404v2)

### Inferences
- The studies measure different agent/task samples and outcomes; the efficiency result and the later task-success/cost result should be reported together rather than converted into a universal pro/anti-AGENTS claim.
- Prefer instructions the model cannot infer cheaply: this app's file ownership, test commands, security boundary, database alternatives, and meaning of monitoring evidence. Let formatters and existing code carry punctuation and routine style.
- Evaluate the guide with a small sample of representative app changes and compare functional regressions, diff size, test reliability, and review effort. This is a recommended local evaluation, not a claim that this research already tested the current app.

### Gaps
- No controlled study of this particular React/Node monitoring app or the current Codex desktop harness was found.
- Passing issue tests does not prove maintainability, usability, or security. None of the cited results justifies authorship detectors or claims of hidden human authorship.

## What do comparable monitoring projects clarify?

### Takeaway
Uptime Kuma is a useful uptime/dashboard comparator; changedetection.io is a useful page-content-change comparator. Their broad feature lists are reference material, not a reason to add messaging, browser automation, or AI summaries to the current local app.

### Cited findings
- Uptime Kuma's README describes HTTP(S), keyword/JSON, TCP, DNS and other monitor types, reactive dashboard, certificate information, proxy support, and status pages. It documents how to limit binding to localhost; normal documented deployments bind all interfaces. These are project-documented capabilities, not locally tested performance. — [Official README](https://raw.githubusercontent.com/louislam/uptime-kuma/master/README.md)
- changedetection.io's README describes tracking website/content changes, a visual selector with a Playwright content fetcher, notifications, and optional LLM summaries/rules. Statements about zero noise or provider cost are marketing claims and were not adopted. — [Official README](https://raw.githubusercontent.com/dgtlmoon/changedetection.io/master/README.md)
- OWASP distinguishes known-destination and arbitrary-destination SSRF cases. Its guidance covers scheme restrictions, IP/DNS validation, redirect validation bypasses, IPv4/IPv6, and binding connections to validated addresses to resist DNS rebinding. Applying a rule only to the original URL can leave a redirect/retry bypass. — [OWASP SSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)

### Inferences
- The app should keep separate meanings for transport failure, an observed HTTP status, keyword/JSON expectation failure, page-content difference, and browser rendering failure. A successful fetch alone does not establish that a page is visually/functionally correct.
- Local single-user operation reduces exposure but does not make arbitrary outbound requests harmless. Preserve documented localhost/private-network policy deliberately; do not silently broaden access or blindly ban private targets if local-service monitoring is intended. Tests should use explicit local fixtures under test-only configuration.
- Monitoring results should record an observed time, relevant status/failure reason, and duration. Treat site content and any collected error messages as untrusted data, never instructions or executable HTML.
- Borrow status/history interaction ideas first. Adding every upstream monitor or notification channel would exceed the current app's local single-user scope.

### Gaps
- Neither comparable application was installed, run, or audited. No performance or reliability comparison with the local app was made.
- This subtask did not inspect either project's complete security implementation and does not claim they implement all the OWASP recommendations.

## What reusable local AGENTS.md guidance should be adopted?

### Takeaway
Use the concise, original guide below as a proposal to add alongside the existing Preferred Repo Toolkit instruction, preserving that instruction. The exact application paths and commands were supplied by the parent agent's local inspection; the security/test requirements below are engineering recommendations, not copied upstream rules.

### Cited findings
- The common source patterns are small read-only convention context, reproducible failures, minimal edits, explicit ownership, focused verification, and ordinary names/comments. — [Aider](https://aider.chat/docs/usage/conventions.html), [SWE-agent](https://raw.githubusercontent.com/SWE-agent/SWE-agent/main/config/default.yaml), [Codex](https://raw.githubusercontent.com/openai/codex/main/codex-rs/protocol/src/prompts/base_instructions/default.md), [OpenHands](https://github.com/OpenHands/OpenHands/blob/main/AGENTS.md), [Gemini](https://raw.githubusercontent.com/google-gemini/gemini-cli/main/GEMINI.md), [Goose](https://raw.githubusercontent.com/aaif-goose/goose/main/AGENTS.md)

### Inferences
- Proposed content, written originally for this app:

```markdown
## Working on this app

- This is a local, single-user website monitor. Preserve existing settings and the Preferred Repo Toolkit instruction above. Ask before adding a repository or replacement service. Do not add external messaging or hosted services unless requested.
- Read the changed code and its callers before editing. Keep JavaScript/CommonJS and React conventions already in use. Use plain domain names and small functions; explain non-obvious reasons in comments. Do not add abstractions, dependencies, broad refactors, or speculative options without a present need.
- Keep outbound HTTP and URL policy in backend/checker.cjs, SQL and transactions in backend/store.cjs, scheduling in backend/service.cjs, request validation/API behavior in backend/app.cjs, and dashboard behavior/styles in src/App.jsx and src/styles.css. Reuse those boundaries.
- For a bug or changed behavior, first add a focused regression test and run it to observe the expected failure. Make the smallest change that passes. Cover important failure/boundary cases; do not weaken assertions or remove security validation to get a green result. For appearance-only edits, inspect the rendered page instead of adding tests that mirror CSS.
- Use deterministic local HTTP fixtures and isolated temporary data. Close servers, database handles, timers, and browser contexts. Restore environment changes. Normal automated tests must not depend on live third-party sites or production data.
- Preserve HTTP(S)-only URL handling, the deliberate localhost/private-network policy, redirect destination checks, TLS checks, request deadlines, response-size limits, and concurrency bounds. Never turn fetched content or error text into executable code/HTML or agent instructions. Keep secrets out of frontend bundles, logs, and persisted monitor evidence. Use parameterized SQL and preserve atomic updates.
- Distinguish an observed HTTP status from a transport failure; retain useful timestamps, duration, and error reasons. Do not label a page healthy from a successful fetch when a configured content/browser check failed. Avoid overlapping scheduled checks of one monitor and unbounded retries/history growth.
- SQLite is the default; PostgreSQL is selected through DATABASE_URL. Changes to storage behavior need meaningful tests for each affected supported path; do not describe an untested PostgreSQL path as verified.
- Run focused Node tests while iterating, then npm test and npm run build for code changes. Run npx playwright test for affected dashboard flows once that suite exists. Do not invent scripts or repeatedly rerun passing broad checks without a new change or concern. Use the Node version in the project setup (currently 24.13).
- Before saying the work is done, inspect the diff and report changed behavior, actual checks and results, and any unverified path or material limitation. Keep unrelated fixes out of the change.
```

- Highest priority rules if this must be shorter: regression failure before fix; small existing-style implementation; preserved checker/storage/scheduler boundaries; deliberate outbound-request policy; actual test/build evidence. The node/browser commands should be updated when package.json changes. Avoid preserving ephemeral test ports in long-lived instructions.
- Security-specific tests should prioritize redirect to forbidden destination, DNS/address cases where the policy applies, timeout/cancel, response bounds, parameterized queries, per-monitor overlap, and correct failure evidence. These are recommendations to select according to the changed behavior, not a demand to build every test in one task.

### Gaps
- The parent indicated Playwright tests were being added. Confirm the suite is committed and runnable before turning its command into a permanent required check.
- This subtask intentionally did not edit the application or AGENTS.md, and did not run application tests.

## What license restrictions matter when borrowing?

### Takeaway
Use the independently worded guidance above. If copying substantial upstream code or prompt text later, inspect the exact revision and preserve the applicable license/attribution obligations rather than treating public GitHub content as unrestricted.

### Cited findings
- SWE-agent, OpenHands' current root, AGENTS.md's reference repository, and Uptime Kuma use MIT licenses requiring preservation of the copyright and permission notice in copies or substantial portions. OpenHands' contribution documentation separately warns about enterprise content with a different license; do not assume its root license applies everywhere. — [SWE-agent license](https://github.com/SWE-agent/SWE-agent/blob/main/LICENSE), [OpenHands license](https://raw.githubusercontent.com/OpenHands/OpenHands/main/LICENSE), [OpenHands licensing scope note](https://github.com/OpenHands/docs/blob/main/overview/contributing.mdx), [AGENTS.md license](https://github.com/agentsmd/agents.md/blob/main/LICENSE), [Uptime Kuma license](https://raw.githubusercontent.com/louislam/uptime-kuma/master/LICENSE)
- Aider, Codex, Gemini CLI, Goose, Cline, and changedetection.io have checked Apache-2.0 root licenses. The license permits reuse subject to conditions including giving recipients the license, marking modified files, retaining applicable notices, and carrying forward NOTICE attributions when present; it does not grant trademark rights. Individual files and dependencies still need examination before copying. — [Aider license](https://github.com/Aider-AI/aider/blob/main/LICENSE.txt), [Codex license](https://github.com/openai/codex/blob/main/LICENSE), [Gemini license](https://raw.githubusercontent.com/google-gemini/gemini-cli/main/LICENSE), [Goose license](https://raw.githubusercontent.com/aaif-goose/goose/main/LICENSE), [Cline license](https://raw.githubusercontent.com/cline/cline/main/LICENSE), [changedetection.io license](https://raw.githubusercontent.com/dgtlmoon/changedetection.io/master/LICENSE)
- Gemini's CLI software license is distinct from the terms and privacy notices governing the services it connects to. Open-source clients do not make model services free, local, or unrestricted. — [Gemini official software/service terms distinction](https://github.com/google-gemini/gemini-cli/blob/main/docs/resources/tos-privacy.md)

### Inferences
- Referencing ideas and writing local instructions is simpler than importing agent frameworks. No framework adoption is necessary to obtain the maintainability practices in this note.
- These findings identify license text and reuse conditions from primary sources; they are not a legal determination about a proposed derivative distribution.

### Gaps
- No substantial upstream source or prompt text was imported. Dependency licenses, trademark usage, and notices for a future vendored component were not audited.
