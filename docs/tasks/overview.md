# Tasks Overview

Tasks are the lightweight work items behind inbox triage and follow‑ups. Each task stores status, priority, labels, and optional source/correlation metadata so you can trace it back to inbound channels or automation runs.

## Status lanes
- **Inbox** — new work to triage
- **Doing** — actively in progress
- **Waiting** — blocked or pending
- **Done** — completed

## Create tasks
- From the UI at `/tasks` (manual)
- Automatically from inbound messages (e.g., Telegram mock inbound creates a task with source + correlation id)

## Task fields
- **title** / **description**
- **status**: `inbox | doing | waiting | done`
- **priority**: `low | medium | high`
- **labels**
- **source**: `{ kind, id }` (optional)
- **correlationIds** (optional)

## Audit events
Task lifecycle updates emit audit events:
- `tasks.created`
- `tasks.updated`
- `tasks.moved`

These events show up in Mission Control and the audit log.
