# Permissions

## What it is
Permissions define what a skill, agent, or workspace is allowed to access. Decisions are stored as grants and audited.

## How to
1. Scan a skill (static-only).
2. Review requested scopes and rationale.
3. Choose **Allow**, **Allow once**, or **Deny**.
4. Optional: set an expiry for time-bounded access.

## Permissions / Safety notes
- Default deny for high-risk scopes.
- **Allow once** is consumed after a single use.
- Expired grants are rejected automatically.
- Permissions are enforced at install/runtime, not just UI.

## Example (skills)
A skill requesting `fs.read` and `net.http` should be granted the minimum scope and a short expiry if possible.

## Troubleshooting
- **Grant not applied:** Check expiry and allow-once status.
- **Unexpected access:** Review the audit log for grant history.
