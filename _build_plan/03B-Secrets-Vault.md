# 03B-Secrets-Vault

## Requirements
- No plaintext secrets at rest or in logs.
- OS keychain where available; encrypted fallback.
- Scoped tokens; rotation support; audit events.

## Evidence
- Transcript: plaintext secrets risk.
- Upstream config paths: src/config/paths.ts (credentials directory).

## Plan
- Implement `vault/` service with adapters:
  - Windows: DPAPI or Windows Credential Manager.
  - macOS: Keychain.
  - Linux: libsecret or encrypted file fallback.
- Encrypt fallback store with user‑supplied passphrase.
- Add CLI for manage/rotate.
