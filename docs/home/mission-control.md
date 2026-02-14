# Mission Control (Home)

Mission Control is the command center for system health, approvals, activity, and pinned widgets.

## Panels
- **System Status**: gateway state, last event time, channels connected, pending approvals.
- **Now running**: last 10 significant audit events.
- **Approvals & Alerts**: pairing approvals, permission requests, channel failures. Includes a **View all approvals** link.
- **Pinned**: dashboards from pinned canvases.

## Data sources
- `/api/mission-control` aggregates:
  - gateway status
  - channels
  - pending approvals (pairing + permissions)
  - recent audit events

## Actions
- Approve pairing requests
- Approve/Deny permission requests
- Open Canvas / Connect Channel / Install Skill (shortcuts)
