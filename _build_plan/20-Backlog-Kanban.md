# 20-Backlog-Kanban

## Inbox
1. Implement Gateway WS auth fail-closed + token config (Depends on: config loader)
2. Implement DM pairing flow (pairing codes + approval) (Depends on: security model)
3. Implement Security Audit command + UI results (Depends on: auth + pairing)
4. Implement Control UI secure-context check + insecure override flag
5. Implement Gateway WS control plane skeleton
6. Implement Health/Status endpoints + UI surface
7. Implement Cron scheduler (at/every/cron) with main vs isolated execution
8. Implement Cron storage at `~/.openclaw/cron/jobs.json` + run history JSONL
9. Implement Heartbeat runner with HEARTBEAT_OK suppression
10. Implement Memory markdown store + sqlite index + search API
11. Implement Skills loader: bundled/managed/workspace precedence
12. Implement SKILL.md parser + metadata gating
13. Implement Skills watcher (load.watch) + session snapshot behavior
14. Implement ClawHub install/update flow (read-only parity stub)
15. Implement Channel adapter base + routing to sessions
16. Implement WhatsApp adapter (pairing + chunking + group isolation)
17. Implement Telegram adapter (pairing + topics)
18. Implement Slack adapter (DM policy + thread sessions)
19. Implement Discord adapter (guild/channel allowlists)
20. Implement WebChat surface (send/receive)
21. Implement Canvas host + A2UI v0.8 support (single panel behavior)
22. Implement Logs + diagnostics (rolling log + UI access)
23. Implement Mission Control UI shell (prototype fidelity)
24. Implement Agents screen (prototype fidelity)
25. Implement Tasks screen (prototype fidelity)
26. Implement Automations screen (prototype fidelity)
27. Implement Skills screen (prototype fidelity)
28. Implement Channels screen (prototype fidelity)
29. Implement Canvas screen (prototype fidelity)
30. Implement Security Center screen (prototype fidelity)
31. Implement Settings screen (prototype fidelity)
32. Implement reduced-motion toggle (disables animations)
33. Implement dark/light theme parity
34. Implement keyboard nav + focus states
35. Add tests: auth/permissions/pairing
36. Add tests: cron/heartbeat/memory
37. Add tests: channel routing + pairing
38. Add E2E tests for vertical slice
39. Write docs: Getting Started + Onboarding
40. Write docs: Security + Pairing + Audit
41. Write docs: Tasks/Automations + Heartbeat + Cron
42. Write docs: Skills system + ClawHub
43. Write docs: Channels + Troubleshooting
44. Write docs: Canvas + A2UI

## Doing

## Waiting

## Done
