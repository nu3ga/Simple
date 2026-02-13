# 05-API-Contracts (Draft)

Evidence: upstream gateway WS control plane (src/gateway/*) and tools list in README/docs.

## Transport
- **WebSocket** for control plane events.
- **HTTP** for admin endpoints + static UI.

## Core WS events (planned)
- `session.create`, `session.update`, `session.message`
- `agent.run`, `agent.result`
- `tool.invoke`, `tool.result`
- `audit.event`
- `config.updated`

## HTTP endpoints (planned)
- `GET /health`
- `GET /status`
- `GET /config` / `PATCH /config`
- `POST /message/send`
- `POST /skills/install`
- `POST /cron/add`

(Exact parity to be verified against upstream server methods list: src/gateway/server-methods-list.ts)
