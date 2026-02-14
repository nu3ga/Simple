# Audit Log

## What it is
The audit log records security-relevant actions like scans, installs, permission decisions, and removals. Each event includes actor, target, and correlationId for tracing.

## How to
1. Open the Audit view.
2. Use filters (time range, actor, action prefix, risk) and search.
3. Click an event to open the detail drawer.
4. Use Trace timeline to stitch multi-step flows.
5. Export JSON for the current filter set.

## Permissions / Safety notes
- Audit events are append-only JSONL in the state directory.
- Correlation IDs connect scan → permission → install → disable/remove.
- Meta fields are text-only and redacted for secrets.

## Export
Use **Export JSON** to download the currently filtered results.

## Troubleshooting
- **Missing events:** Check time range and filters; confirm gateway is running.
- **Unclear timeline:** Open the trace drawer for correlationId.
- **Retention:** If events are missing, verify log rotation/retention settings.
