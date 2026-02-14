# Canvas Overview

Canvas is the agent-to-UI workspace for safe, premium panels (dashboards, checklists, forms, reports). It renders **only** structured blocks; no arbitrary HTML/JS.

## Key behaviors
- **Pinned + Recent** sidebar
- **Top bar** with title, Pin/Unpin, Export (HTML placeholder), Share (placeholder)
- **Agent render protocol**: agents send a CanvasDoc payload; gateway validates + sanitizes
- **Audit trail**: `canvas.rendered` includes correlationId, canvasId, and source

## Safety
- Markdown sanitized and **HTML disabled** (`allowHtml: false`)
- Block types are fixed and validated
- Actions are **declarative** and routed through permission checks

## Signature demo
Telegram inbound → Task Brief canvas → pin persists → export placeholder works.

## Pin to dashboard
1. Open the Canvas page and pin a canvas.
2. Return to Home to see it under **Pinned**.
3. Click a widget to open the full canvas or unpin from the widget menu.
