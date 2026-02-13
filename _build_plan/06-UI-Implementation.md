# 06-UI-Implementation

Source: C:\Users\edgol\Desktop\simple\inputs\command_center_ui_prototype_previewable.jsx

## Required nav routes (from NavKey)
- Home / Mission Control (`home`)
- Agents (`agents`)
- Tasks (`tasks`)
- Automations (`automations`)
- Skills (`skills`)
- Channels (`channels`)
- Canvas (`canvas`)
- Security (`security`)
- Settings (`settings`)

## UI commitments
- **Exact content/IA** from prototype.
- **Responsive** (small/medium/large), sidebar collapse/drawer.
- **Theme parity** (dark + light).
- **Reduced motion toggle** disables animations.
- **Accessibility**: keyboard navigation, focus states, contrast.

## Component inventory (from prototype)
- Sidebar nav, top command bar (Cmd/Ctrl+K).
- Cards + badges + tables for agents/tasks/skills/channels.
- Dialogs/sheets for details and approvals.
- Alerts list and approvals pipeline.
- Risk badges (low/medium/high).

## Implementation plan (Phase 1)
- SPA served by the Gateway (loopback default) per ADR-0006.
- Recreate prototype components in our UI stack (React + Tailwind + shadcn UI).
- Wire data to backend via typed API contracts.
- Implement reduced-motion toggle to disable framer-motion transitions.

(Will map each screen and component after full prototype scan.)
