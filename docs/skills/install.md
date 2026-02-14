# Skills: Install

## What it is
A safe-by-default flow to scan, review permissions, select a sandbox, and install a skill. Scans are static-only and do not execute code.

## How to
1. Open the Skills screen.
2. Choose the source (local path or registry).
3. Run **Scan** to perform static checks (manifest validation, hash, signature presence, heuristics).
4. Review the Risk Card and detected capabilities.
5. Review permissions and choose **Allow**, **Allow once**, or **Deny**.
6. Select a sandbox (Strict recommended).
7. Install the skill.

## Permissions / Safety notes
- Scans are **static-only** and do **not** execute skill code.
- Install requires explicit permission decision and sandbox selection.
- Unsigned skills are clearly labeled.
- Use **Strict** sandbox by default; broaden only if needed.
- “Allow once” grants are consumed after use.

## Troubleshooting
- **Scan fails:** Verify the skill has a valid `skill.json` manifest.
- **Install blocked:** Check that permissions were granted and not expired.
- **Skill missing:** Confirm the source path and version are correct.
