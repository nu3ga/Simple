# 13-Documentation-System

Evidence: upstream docs use Mintlify (docs.json) and markdown pages in docs/.

## Docs platform
- Use Mintlify‑compatible structure in `C:\Users\edgol\Desktop\simple\docs`.
- Maintain sidebar structure derived from upstream docs.json.
- ADRs are stored in repo root `decisions/` (see ADR-0006); legacy ADRs exist under `_build_plan/decisions` and should be migrated over time.

## Page template (required sections)
- What it is
- When to use
- How to
- Permissions/Safety notes
- Troubleshooting

## PR checklist
- Every feature must ship with docs + in‑app help.
