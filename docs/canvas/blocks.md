# Canvas Blocks (Schemas + Safety)

All blocks are validated. Unknown types are rejected. Actions are declarative only.

## CanvasDoc
```
{
  "id": "canvas:...",
  "schemaVersion": 1,
  "title": "Task Brief",
  "createdAt": "...",
  "updatedAt": "...",
  "pinned": false,
  "source": { "kind": "channel", "id": "telegram:chat:123" },
  "blocks": [ ... ]
}
```

### Meta
```
{
  "id": "block:...",
  "order": 1,
  "title": "Optional",
  "actions": [{ "id":"save", "label":"Save", "kind":"save_form", "payload": { "target": "task:create" } }],
  "density": "compact"
}
```

## Block types
### markdown
```
{ "type":"markdown", "data": { "text": "# Title", "allowHtml": false }, "meta": { "id":"block:1", "order":1 } }
```
### checklist
```
{ "type":"checklist", "data": { "items": [{"id":"1","text":"Step","checked":false}] }, "meta": { "id":"block:2", "order":2 } }
```
### table
```
{ "type":"table", "data": { "columns": [{"key":"field","label":"Field"}], "rows": [{"id":"row-1","field":"Priority","value":"High"}] }, "meta": { "id":"block:3", "order":3 } }
```
### form
```
{ "type":"form", "data": { "fields": [{"id":"f1","label":"Title","kind":"text","value":""}] }, "meta": { "id":"block:4", "order":4, "actions":[{"id":"save","label":"Save","kind":"save_form"}] } }
```
### diff
```
{ "type":"diff", "data": { "before":"old", "after":"new" }, "meta": { "id":"block:5", "order":5, "language":"text" } }
```
### notice
```
{ "type":"notice", "data": { "variant":"info", "title":"Summary", "body":"..." }, "meta": { "id":"block:6", "order":6 } }
```

## Safety rules
- **allowHtml must be false** (always sanitized)
- Max blocks: 50
- Max markdown length: 50k
- Max diff length: 200k
- Unknown types rejected
