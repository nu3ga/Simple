# Parity Notes — Tasks & Automations

## Upstream behavior summary (evidence)
- Cron scheduler persists jobs under `~/.openclaw/cron/` and supports schedule kinds: `at`, `every`, `cron` (docs/automation/cron-jobs.md — “Where cron jobs are stored”, “Schedules”).
- Two execution styles: main session system events (heartbeat-coupled) and isolated agent turns with delivery modes (docs/automation/cron-jobs.md — “Main vs isolated execution”, “Payload shapes”).
- Webhooks: token-protected `/hooks/wake` and `/hooks/agent` endpoints; loopback/tailnet recommended (docs/automation/webhook.md — “Auth”, “Endpoints”, “Security”).
- Cron vs heartbeat guidance distinguishes exact scheduling vs periodic awareness (docs/automation/cron-vs-heartbeat.md — “Quick Decision Guide”).
- Code map indicates upstream cron lives under `src/cron/*` and gateway cron server modules (upstream-code-map.md — “cron/”).

## Our current behavior
- SQLite-backed tasks, automations, runs, approvals, idempotency tables with persisted `nextRunAt`, `lastRunAt`, `lastError`.
- Scheduler loop (10s) with maxConcurrency=1 per automation; skips overlapping runs and writes audit metadata.
- Webhook trigger endpoint (loopback-only, token-protected) with idempotency replay window (24h) and rate limiting.
- Task board UI at `/tasks` and automation builder/detail UI at `/automations`.
- Approval gate enforcement via policies; approvals visible in Mission Control + Approvals UI.
- Audit events emitted for tasks/automations/approvals.

## Parity gaps (with evidence)
- Upstream cron supports `at` and `every` schedules + delivery modes (docs/automation/cron-jobs.md).
- Upstream has cron CLI and payload execution modes (docs/automation/cron-jobs.md; upstream-code-map.md: src/cron/*).
- Webhook endpoints differ (`/hooks/wake`, `/hooks/agent` vs our per-automation path) (docs/automation/webhook.md).
- Cron vs heartbeat guidance needs explicit doc cross-link in our docs (docs/automation/cron-vs-heartbeat.md).

## Decisions / upgrades (100× better)
- Human-friendly automation builder with approval gates (implementable via existing permissions + audit). 
- Mission Control wiring for approvals + runs (premium UX), no security downgrade.
- Task board linked to audit/correlation for traceability.
- Added dry-run mode: sandboxed simulation that renders a pinned Canvas diff preview before live execution.

## Acceptance checklist
- Task board with Inbox/Doing/Waiting/Done; tasks linked to source/correlation/canvas.
- Automations: schedule + webhook triggers stored persistently; approval gates enforced.
- Runs history with rerun and clear failure states.
- Audit events emitted for tasks/automations/approvals.
- Webhooks token-protected, loopback by default, rate-limited.
- Tests: unit (cron parsing, policy), integration (persistence), E2E (Telegram inbound → task; automation run).
- Docs: tasks + automations + webhooks + troubleshooting.

## Drift Check (implementation snapshot)
- Implemented: persisted scheduler (cron + timezone via cron-parser/luxon), webhook triggers with token + loopback + idempotency + rate limit, approval gating, task board, audit events.
- Deferred (still gaps): `at`/`every` schedule kinds, cron CLI parity, delivery announce modes, run retention policies, webhook transforms, upstream endpoint names.
- 100× better upgrades shipped: NL automation builder UX, approvals surfaced in Mission Control + Approvals UI, tasks linked to channel correlations.

## Drift Check (2026-02-15 resume pass)
- Revalidated required references before changes: `_evidence/docs-distill-pack.md`, `_evidence/upstream-code-map.md`, `_build_plan/09-Tasks-Automations.md`, `_build_plan/05-API-Contracts.md`.
- Added pragmatic upgrade without security downgrade: `POST /api/automations/:id/dry-run` creates `executionMode: dry_run` run + pinned Canvas diff preview; no live side effects.
- Updated UI (`/automations/:id`) with dry-run action + direct Canvas preview link.
- Added automated coverage: `tests/automations-dry-run-api.test.js`.
- Remaining parity deltas unchanged: upstream cron schedule breadth (`at`/`every`), cron CLI shape, and upstream webhook endpoint naming.
