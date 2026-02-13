import test from "node:test";
import assert from "node:assert";
import { createPairingRequest, approvePairingRequest, listPairingRequests } from "../src/pairing/store.js";

test("pairing request lifecycle", () => {
  const req = createPairingRequest("telegram", "+123");
  assert.ok(req.code);
  const list = listPairingRequests();
  assert.ok(list.find((r) => r.code === req.code));
  const approved = approvePairingRequest("telegram", req.code);
  assert.ok(approved?.approved);
});
