# Canvas Troubleshooting

## Nothing renders
- Verify the canvas list has entries.
- Confirm the gateway token is provided.
- Check audit log for `canvas.rendered`.

## Actions don’t run
Actions are placeholders in v1. If an action requires permission, it triggers a permission request.

## Export fails
Export is a placeholder HTML file in v1. If it fails, verify the canvas exists and you’re authenticated.
