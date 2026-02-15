# Automations Overview

Automations let you schedule or trigger action plans. v1 supports schedule and webhook triggers with approval gates and audit trails.

## Triggers
### Schedule
```json
{ "kind": "schedule", "cron": "0 9 * * *", "timezone": "Europe/Riga" }
```
- Uses cron-parser + Luxon for DST-safe scheduling.
- `nextRunAt` and `lastRunAt` are persisted in SQLite.
- On boot, `nextRunAt` is recomputed only when missing/invalid.
- Runs never overlap: maxConcurrency=1 per automation; overlapping runs are skipped with audit metadata.

### Webhook
```json
{ "kind": "webhook", "path": "/hooks/automations/demo", "secretRef": "secret:token", "rateLimit": "10/min" }
```
- Loopback-only by default.
- Token-protected via `Authorization: Bearer <token>` or `x-openclaw-token`.
- Rate-limited per automation.
- Idempotency supported via `Idempotency-Key` (24h replay window).

## Approval gates
Policies:
- `always_ask`
- `ask_high_risk`
- `never_ask` (only for low-risk scopes; high-risk scopes will require approval)

Approvals never bypass permissions. If approval is required and not granted, runs are blocked and an approval request is created.

## Runs
- Stored in SQLite with status, timestamps, and optional idempotency key.
- Execution modes: `live` and `dry_run`.
- Audit events emitted for start/success/failure.

## Dry-run mode (100× better, security-safe)
- Endpoint: `POST /api/automations/:id/dry-run`
- Behavior: executes a sandboxed simulation only (no side effects, no outbound calls).
- **Dry-run never performs external actions.**
- Output: creates a pinned Canvas preview with a JSON diff (`before` → `after`) and records a run with `executionMode: "dry_run"`.
- This gives operators a fast preflight check before enabling or manually running live automations.

## Audit events
- `automations.created`
- `automations.enabled`
- `automations.disabled`
- `automations.run_started`
- `automations.run_succeeded`
- `automations.run_failed`
- `automations.run_skipped`
- `approvals.requested`
- `approvals.decided`

## UI routes
- `/automations` list
- `/automations/new` builder
- `/automations/:id` detail + runs

## Cron vs heartbeat
Use scheduled automations for exact timing. Use heartbeat checks for periodic, drift‑tolerant monitoring.
