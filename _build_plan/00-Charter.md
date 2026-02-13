# 00-Charter

## Mission
Build a full OpenClaw clone with feature parity to upstream, then evolve it into a premium, safer, more powerful local‑first AI agent command center. UI must match the provided JSX prototype exactly (no content/IA changes).

## Non‑negotiables (from user)
- Local‑first default; no cloud dependency for core operation.
- Safety‑first: permissions, provenance, isolation, scanning, auditability.
- Feasible, incremental vertical‑slice first.
- Maintainable: typed contracts, tests, lint, docs, CI, release pipeline.
- UI faithful to prototype + responsive + dark/light + reduced motion + a11y.

## Evidence anchors
- Upstream positioning & features (README): C:\Users\edgol\Desktop\openclaw-main\openclaw-main\README.md
- Offline GitHub README capture: C:\Users\edgol\Desktop\simple\inputs\openclaw_github_page.html
- Upstream code entrypoints and modules: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\openclaw.mjs; src\entry.ts; src\gateway\*
- Config/schema: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\src\config\zod-schema.ts; src\config\paths.ts
- Transcript insights: C:\Users\edgol\Desktop\simple\_evidence\transcript-insights.md

## Success criteria
- Feature parity with upstream (tracked in 01‑Parity‑Matrix.md) using evidence references.
- Vertical slice: working gateway + UI + agent + memory + heartbeat + skill install + automation + canvas + audit log.
- Docs parity with upstream (01A‑Docs‑Parity‑Matrix.md).
