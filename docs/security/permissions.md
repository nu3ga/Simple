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
- Precedence: **workspace policy > agent policy > skill policy**.
- High-impact scopes require an explicit confirmation step.

## Scope list (v1)
Filesystem: `fs.read`, `fs.write`, `fs.list`, `fs.delete`
Commands: `exec.run` (high), `exec.shell` (high)
Network: `net.connect`, `net.local`
Secrets: `secrets.read`, `secrets.write`
Integrations: `gmail.read`, `gmail.send`, `calendar.read`, `calendar.write`, `browser.read`, `browser.write`
System: `audit.read`, `settings.write`

## Example (skills)
A skill requesting `fs.read` and `net.connect` should be granted the minimum scope and a short expiry if possible.

## Effective access
The UI shows the resolved decision and the source policy (workspace / agent / skill) that determines the effective result.
Reason strings:
- “Blocked by workspace policy.”
- “Allowed by workspace policy.”
- “Blocked by agent policy.”
- “Allowed by agent policy.”
- “Blocked by skill policy.”
- “Allowed by skill policy.”
- “No explicit policy found — using safe default.”

Example:
If a skill is allowed but the workspace policy denies, the result is **Denied** with reason “Blocked by workspace policy.”

## Troubleshooting
- **Grant not applied:** Check expiry and allow-once status.
- **Unexpected access:** Review the audit log for grant history.
