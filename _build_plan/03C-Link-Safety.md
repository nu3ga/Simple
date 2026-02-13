# 03C-Link-Safety

## Requirements
- Sanitize inbound links from channels.
- Disallow untrusted HTML; avoid auto‑open.
- Provide user confirmation and safe preview.

## Evidence
- Transcript: link‑based RCE / token exfil risk.
- README: treat inbound DMs as untrusted input.

## Plan
- URL parser + allowlist for schemes (http/https only).
- Strip data:, file:, javascript:.
- Provide safe “copy link” and “open externally” prompts.
- Log all link openings to audit log.
