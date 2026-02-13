# 04-Data-Model (Draft)

Evidence: upstream config schema (src/config/zod-schema.ts) and concepts docs in upstream docs folder.

## Core entities (JSON shapes)

### Agent
```json
{
  "id": "agent_...",
  "name": "string",
  "workspacePath": "string",
  "modelProfile": "string",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

### Session
```json
{
  "id": "sess_...",
  "agentId": "agent_...",
  "channel": "whatsapp|telegram|slack|discord|webchat|...",
  "threadId": "string|null",
  "status": "active|archived",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

### Message
```json
{
  "id": "msg_...",
  "sessionId": "sess_...",
  "role": "user|assistant|tool",
  "content": "string",
  "attachments": [{"type":"image|audio|file","path":"string"}],
  "createdAt": "ISO-8601"
}
```

### MemoryDoc
```json
{
  "id": "mem_...",
  "path": "memory/2026-02-13.md",
  "type": "daily|longterm|soul|user|agents",
  "updatedAt": "ISO-8601"
}
```

### Skill
```json
{
  "id": "skill_...",
  "name": "string",
  "source": "bundled|managed|workspace",
  "version": "string",
  "permissions": ["browser","filesystem","network", "cron", "nodes"],
  "provenance": {"publisher":"string","signature":"string"},
  "installedAt": "ISO-8601"
}
```

### Automation (Cron)
```json
{
  "id": "auto_...",
  "schedule": {"kind":"cron|every|at","expr":"string"},
  "payload": {"kind":"agentTurn|systemEvent","message":"string"},
  "enabled": true,
  "createdAt": "ISO-8601"
}
```

### AuditEvent
```json
{
  "id": "audit_...",
  "actor": "user|system|agent",
  "action": "string",
  "target": "string",
  "context": {"sessionId":"..."},
  "createdAt": "ISO-8601"
}
```
