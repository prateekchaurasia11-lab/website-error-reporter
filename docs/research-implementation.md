# Research applied to Website Error Reporter

Implemented and verified on 9 December 2026 in `D:/web error report`.

The [research synthesis](../reports/website-monitoring-and-ai-coding.md) covers 19 distinct research works, seven coding-agent projects, four monitoring comparators, the AGENTS.md format and OWASP guidance. This is a targeted review, not an exhaustive inventory. Original notes and source-access limitations are under `research_notes/website-monitoring-and-ai-coding/`.

## What changed because of the evidence

| Evidence or reference | Engineering adaptation | Executed verification |
| --- | --- | --- |
| [EvalPlus](https://arxiv.org/abs/2305.01210), [test-guided generation](https://arxiv.org/html/2402.13521v2), [self-repair study](https://arxiv.org/abs/2306.09896) | Behavioral regressions and execution check requirements. Specific reviewer findings drive repairs. Tests challenge network boundaries, concurrent/stale updates and UI focus. | Backend/browser suites pass; material review regressions were observed failing before fixes. |
| [Metastable Failures](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang), [Blackbox Exporter](https://github.com/prometheus/blackbox_exporter/blob/master/CONFIGURATION.md) | One monotonic timeout budget covers DNS, redirects, a 150 ms retry delay and at most two attempts. Four workers bound concurrency. Shutdown cancels queued work. | Overall-deadline, unresolved-DNS, worker-ceiling and queued-shutdown tests. |
| [The Tail at Scale](https://research.google/pubs/the-tail-at-scale/), [Pingmesh](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/pingmesh_sigcomm2015.pdf) | Persist each attempt's status, duration and explanation, including a failure before successful retry. Report total check duration separately. Detail panels/CSV expose the evidence. | Retry-evidence and persistence tests, history and CSV flows. This adapts measurement principles rather than reproducing either system. |
| [Failure-detector QoS](https://www.microsoft.com/en-us/research/publication/quality-service-failure-detectors/), [partial reachability](https://arxiv.org/abs/2412.09711) | Label results as observations from this server. Success rate means successful retained samples, not global or continuous availability. Distinguish HTTP responses, transport failures and local validation blocks. | Outcome tests, render inspection and README definitions. No statistical guarantees are claimed. |
| [Aider](https://aider.chat/docs/usage/conventions.html), [SWE-agent](https://raw.githubusercontent.com/SWE-agent/SWE-agent/main/config/default.yaml), [Codex](https://raw.githubusercontent.com/openai/codex/main/codex-rs/protocol/src/prompts/base_instructions/default.md), [OpenHands](https://github.com/OpenHands/OpenHands/blob/main/AGENTS.md), [AGENTS research](https://arxiv.org/html/2602.11988v3) | A short, original AGENTS.md preserves the user's toolkit rule and records real commands, module ownership, trust boundaries, plain naming and evidence requirements. React forms/details/shared components are separate from the page coordinator. | Formatting/build/behavior checks. The instructions are saved; external agent frameworks were not installed or benchmarked. |
| [OWASP SSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) | Restrict protocols/ports/credentials; reject private/reserved targets; validate all DNS answers and each redirect; pin addresses into socket lookup and retain TLS checks. | Mixed-DNS/private-redirect/reserved-address tests and a real local socket test of supplied-address lookup. |

These are original engineering adaptations informed by sources, not verbatim paper instructions or implementations of their named algorithms. No scientifically established universal “human coding style” was found. Clear names, explicit units, direct control flow, useful comments and verified behavior are the chosen maintainability criteria; style does not establish authorship.

## Review fixes

The independent review identified six issues, all addressed:

1. Explicit native IPv6 global-unicast restriction closes the address library's permissive fallback for unknown ranges.
2. The development proxy preserves Host so same-origin browser mutations work.
3. Monitor revisions invalidate results from superseded settings, including pause/resume cycles.
4. Forms submit editable fields only; partial updates merge atomically, preserving changes from another tab.
5. Incident rows keep stable component identities and keyboard focus across polling.
6. Closed mobile navigation leaves the focus order; the open drawer traps focus, supports Escape and restores focus on close.

Research-driven coverage additionally checks deadlines, persisted attempts, actual socket lookup, worker limits, shutdown and due-schedule execution.

## Verification

- `npm test`: **17 passed, 0 failed**.
- `npm run test:ui`: **2 passed**. The desktop flow covers creation, a controlled outage, acknowledgement, recovery, a stale edit, CSV download and deletion confirmation. The mobile flow covers focus order, Escape/focus restoration and overflow at 390 px. Tests use isolated memory storage and controlled external-network outcomes; they do not seed the live workspace.
- `npm run build`: production bundle succeeded.
- `npm run format:check`: all matched files passed.
- Live `https://example.com` probe: **HTTP 200 / UP**, one attempt, **963 ms** in this run. One observation, not a benchmark or ongoing availability claim.
- npm installation audit reported **0 vulnerabilities** for installed dependencies; that does not establish absence of all vulnerabilities.
- Desktop/mobile screenshots inspected. The browser-control runtime failed to initialize, so verification used installed Microsoft Edge through Playwright.

## Scope and unverified paths

SQLite is exercised locally. PostgreSQL support/schema and the Dockerfile are implemented, but PostgreSQL/Docker are not installed here, so their runtime paths were not executed. No public deployment was performed. Public use requires HTTPS, authentication and process supervision; the default server is for one local operator.

Incidents open on one final abnormal check and resolve on one normal check; in-check retries remain visible. Configurable consecutive-failure/recovery policies may help if actual alert noise appears, but Gatus defaults are not scientific constants. No φ-accrual, probabilistic detector optimization, multi-location measurement, browser-rendered checks, automatic remediation or AI diagnosis is claimed.

Node cannot cancel an underlying OS DNS lookup after the caller's deadline. Late replies are discarded and never used for a request. Timers bound waiting/request lifetime subject to event-loop scheduling. Manual runs are included in retained sample success rate; it is not time-weighted uptime.

## Follow-up: false address block on a DNS64 network

The user's `vigilronyx.com` check exposed a missing case: local DNS returned the public IPv4 address `43.204.115.22` and its well-known NAT64 form `64:ff9b::2bcc:7316`. Rejecting every special-purpose IPv6 range caused the whole check to be blocked. The [IANA registry](https://www.iana.org/assignments/iana-ipv6-special-registry/iana-ipv6-special-registry.xhtml) marks this exact `/96` translation prefix globally reachable; [RFC 6052](https://www.rfc-editor.org/rfc/rfc6052.html) defines its IPv4 mapping.

`assertPublicAddress` now validates the final four bytes as an IPv4 destination for this exact prefix. Public translations are accepted; private/reserved embedded destinations and the distinct local-use `64:ff9b:1::/48` remain blocked. Literal URLs, DNS answers and redirects all use the same validator, and the transport keeps the original validated addresses pinned. This is a standards-specific correction, not a site allowlist or a general exception for reserved networks.

Two positive regression cases failed before the patch. After the patch, all **21 backend tests**, the production build and formatting checks passed. Coverage includes NAT64-only/mixed public DNS, embedded private/reserved targets, mixed unsafe DNS answers and private translated redirects. An independent review found no actionable issue with this scoped change. A direct live check of `https://vigilronyx.com/` returned **HTTP 200 / UP**. Earlier recorded blocked results remain unchanged as history.
