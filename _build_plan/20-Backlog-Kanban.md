# 20-Backlog-Kanban

## Inbox
1. Implement Permissions UI (request/approve/deny)
2. Implement Audit UI page (view + filters)
3. Inline trace expansion (experimental) — consider compact 2–3 event peek; only if virtualization + focus remain clean
4. Implement Permissions enforcement model + policy storage
5. Implement Skills screen (prototype fidelity)
6. Implement Security Center screen (prototype fidelity)
7. Implement Logs + diagnostics (rolling log + UI access)
8. Implement Channels screen (prototype fidelity)
9. Implement Mission Control UI shell (prototype fidelity)
10. Implement Control UI secure-context check + insecure override flag
11. Implement Security Audit command + UI results (Depends on: auth + pairing)
12. Implement Gateway WS control plane skeleton
13. Implement Cron scheduler (at/every/cron) with main vs isolated execution
14. Implement Cron storage at `~/.openclaw/cron/jobs.json` + run history JSONL
15. Implement Heartbeat runner with HEARTBEAT_OK suppression
16. Implement Memory markdown store + sqlite index + search API
17. Implement Skills loader: bundled/managed/workspace precedence
18. Implement SKILL.md parser + metadata gating
19. Implement Skills watcher (load.watch) + session snapshot behavior
20. Implement Channel adapter base + routing to sessions
21. Implement WhatsApp adapter (pairing + chunking + group isolation)
22. Implement Telegram adapter (pairing + topics)
23. Implement Slack adapter (DM policy + thread sessions)
24. Implement Discord adapter (guild/channel allowlists)
25. Implement WebChat surface (send/receive)
26. Implement Canvas host + A2UI v0.8 support (single panel behavior)
27. Implement Agents screen (prototype fidelity)
28. Implement Tasks screen (prototype fidelity)
29. Implement Automations screen (prototype fidelity)
30. Implement Canvas screen (prototype fidelity)
31. Implement Settings screen (prototype fidelity)
32. Implement reduced-motion toggle (disables animations)
33. Implement dark/light theme parity
34. Implement keyboard nav + focus states
35. Add tests: cron/heartbeat/memory
36. Add tests: channel routing + pairing
37. Write docs: Getting Started + Onboarding
38. Write docs: Tasks/Automations + Heartbeat + Cron
39. Write docs: Skills system + ClawHub
40. Write docs: Canvas + A2UI

## Doing

## Waiting

## Done
1. Implement Gateway WS auth fail-closed + token config (Depends on: config loader)
2. Implement DM pairing flow (pairing codes + approval) (Depends on: security model)
3. Implement Health/Status endpoints + UI surface
4. Add tests: auth/pairing
5. Add E2E tests for vertical slice
6. Write docs: Security + Pairing + Audit
7. Write docs: Channels + Troubleshooting
8. Implement Skills install safe flow (ClawHub + local bundle validation + signature stub)
9. Channels thin slice: Telegram integration + routing + inbox + audit events
10. Canvas v1: safe blocks + render protocol + UI + export placeholder
