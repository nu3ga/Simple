import test from "node:test";
import assert from "node:assert";
import { resolveEffectivePolicy, requiresHighImpactConfirm, resolveEffectiveAccess } from "../src/permissions/resolve.js";

const scopes = [
  { scope: "fs.read", rationale: "Reads", risk: "low" },
  { scope: "exec.run", rationale: "Run", risk: "high" },
];

test("policy precedence workspace > agent > skill", () => {
  const effective = resolveEffectivePolicy([
    { id: "1", subject: { kind: "skill", skillId: "s", version: "1" }, decision: "allow", scopes: [], expiresAt: null },
    { id: "2", subject: { kind: "agent", agentId: "a" }, decision: "deny", scopes: [], expiresAt: null },
    { id: "3", subject: { kind: "workspace", workspaceId: "w" }, decision: "deny", scopes: [], expiresAt: null },
  ]);
  assert.equal(effective.source, "workspace");
  assert.equal(effective.decision, "deny");
  assert.equal(effective.reason, "Blocked by workspace policy.");
});

test("high impact confirm required when high scope selected", () => {
  const selected = ["exec.run"];
  assert.equal(requiresHighImpactConfirm(scopes, selected), true);
});

test("effective access denied by workspace policy", () => {
  const access = resolveEffectiveAccess({
    policies: [
      { id: "w", subject: { kind: "workspace", workspaceId: "ws:default" }, decision: "deny", scopes: [], expiresAt: null },
      { id: "a", subject: { kind: "agent", agentId: "agent:operator" }, decision: "allow", scopes: [], expiresAt: null },
      { id: "s", subject: { kind: "skill", skillId: "skill:pdf", version: "1.1.0" }, decision: "allow_once", scopes: [], expiresAt: null, remainingUses: 1 },
    ],
    selectedScopes: ["fs.read", "net.connect", "exec.run"],
    allowOnceSelected: false,
    expiry: null,
  });
  assert.equal(access.result, "Denied");
  assert.equal(access.reason, "Blocked by workspace policy.");
});
