# 03A-Threat-Model

## Primary threats
1) **Prompt injection via channels** (malicious messages)
2) **Malicious skills / supply‑chain** (exfiltration)
3) **Token/credential theft** (plaintext secrets, link‑based RCE)
4) **Unauthorized remote access** (exposed gateway)
5) **Unsafe automations** (silent actions)

## Mitigations
- **Pairing + allowlists** for DMs (README security defaults).
- **Permission prompts + scopes** for skills/tools.
- **Sandbox execution** with network off by default.
- **Secrets vault** + no plaintext storage.
- **Link safety** (sanitize, disallow script/HTML).
- **Audit logs** for all actions.

Evidence: README.md security defaults; transcript risks; docs/gateway/security.
