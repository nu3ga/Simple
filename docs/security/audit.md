# Audit Log

## What it is
The audit log records security-relevant actions like scans, installs, permission decisions, and removals. Each event includes actor, target, and correlationId for tracing.

## How to
1. Open the Audit view.
2. Filter by time, action, actor, or target.
3. Use correlationId to stitch multi-step flows.

## Permissions / Safety notes
- Audit events are append-only JSONL in the state directory.
- Correlation IDs connect scan → permission → install → disable/remove.

## Troubleshooting
- **Missing events:** Confirm the gateway is running and writing to the audit store.
- **Unclear timeline:** Filter by correlationId to view the full chain.
