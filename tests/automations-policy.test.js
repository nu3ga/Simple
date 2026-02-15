import test from "node:test";
import assert from "node:assert";
import { evaluateApprovalPolicy } from "../src/automations/policy.js";

test("always_ask requires approval", () => {
  const result = evaluateApprovalPolicy("always_ask", ["fs.read"]);
  assert.equal(result.requiresApproval, true);
});

test("ask_high_risk requires approval only for high risk", () => {
  const low = evaluateApprovalPolicy("ask_high_risk", ["fs.read"]);
  assert.equal(low.requiresApproval, false);
  const high = evaluateApprovalPolicy("ask_high_risk", ["exec.run"]);
  assert.equal(high.requiresApproval, true);
});

test("never_ask blocked for high risk", () => {
  const high = evaluateApprovalPolicy("never_ask", ["exec.run"]);
  assert.equal(high.requiresApproval, true);
});
