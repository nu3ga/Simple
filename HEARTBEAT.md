# Heartbeat — Night Shift (safe mode)
If outside active hours, do nothing.
1) Read PROJECT_BIBLE.md to refresh scope, key paths, and current phase.
2) Re-scan upstream OpenClaw docs/code notes for missing parity items.
3) Update these only if needed:
- _build_plan/01-Parity-Matrix.md
- _build_plan/01A-Docs-Parity-Matrix.md
- _build_plan/20-Backlog-Kanban.md and 21-Backlog-Kanban.json
- docs/* (only parity stubs or small fixes)
- _evidence/* (brief notes)
4) Write a nightly brief to: _evidence/nightly-brief/YYYY-MM-DD.md
Nightly brief format:
- Reviewed:
- Changes made (file list):
- Parity gaps found (with evidence):
- Top 5 recommended next tasks:
- Needs approval (nothing risky is executed):
Hard rules:
- Do NOT run shell/exec commands.
- Do NOT install skills/extensions.
- Do NOT change secrets/env files.
- Do NOT change network exposure settings.
- If a risky change is needed, write it under “Needs approval” only.
If nothing meaningful needs attention: HEARTBEAT_OK
