# 03-Security-Model

## Evidence anchors
- Upstream security defaults: README.md (DM pairing, allowlists).
- Security docs: docs/gateway/security (local offline in upstream docs folder).
- Transcript risks: plaintext secrets + link‑based RCE risk + malicious skills.

## Security pillars (local‑first)
1) **Explicit permissions + approvals**
   - Least privilege scopes with expiry; per‑skill/tool prompts.
2) **Provenance & integrity**
   - Skills must include provenance metadata; verify signatures where available.
3) **Sandboxing / isolation**
   - Skills run in restricted environment; network disabled by default.
4) **Secret safety**
   - Secrets vault; never plaintext; no logging; rotation support.
5) **Link safety**
   - Sanitize URLs; no untrusted HTML; open external links in safe contexts.
6) **Auditability**
   - Every action emits audit log (who/what/when/why).

## Defaults
- **DM pairing**: unknown senders require pairing code (align with upstream README).
- **Network off** for skills until approved.
- **Local bind**: gateway binds to loopback by default.

## Security controls (Phase 1)
- Permission gate for: channel pairing, skill install, automation schedule, tool invocation.
- Audit log for all actions.
- Link safety filters on inbound messages.
