# Upstream Repo Notes (offline GitHub HTML capture)

Source: file:///C:/Users/edgol/Desktop/simple/inputs/openclaw_github_page.html

## Captured README excerpts (from HTML)
- Repo title: “🦞 OpenClaw — Personal AI Assistant”.
- Summary: personal AI assistant; runs locally; multi‑channel support; gateway as control plane.
- Installation snippets: `npm install -g openclaw@latest` and `openclaw onboard --install-daemon`.
- Quick start: `openclaw gateway --port 18789 --verbose`, `openclaw message send ...`, `openclaw agent --message ...`.
- Highlights list includes: Gateway, channels, multi‑agent routing, voice wake/talk mode, canvas, tools, companion apps, onboarding + skills.
- Security defaults for DMs: pairing policy; pairing approval via `openclaw pairing approve <channel> <code>`.
- Gateway exposure via Tailscale Serve/Funnel; loopback enforced.
- Docs references: gateway security, troubleshooting, configuration, tools, web UI.

## Repo metadata signals
- MIT license is shown in repo header.
- Releases: latest shown in HTML capture as **openclaw 2026.2.12** with “+ 40 releases”.
- Contributors: large list; HTML mentions “+ 549 contributors”.

## Notes on offline capture limitations
- The HTML includes full README body and badges; star/fork counts appear as placeholders without explicit numeric values in the capture.
- Some dynamic widgets (Used by, repo stats) show “error while loading” in capture.
