import test from "node:test";
import assert from "node:assert";
import { validateCanvasDoc, sanitizeMarkdown } from "../src/canvas/schema.js";

const baseDoc = {
  schemaVersion: 1,
  title: "Doc",
  source: { kind: "manual", id: "user" },
  blocks: [
    {
      type: "markdown",
      data: { text: "Hello", allowHtml: false },
      meta: { id: "block:1", order: 1 },
    },
  ],
};

test("sanitizeMarkdown strips html", () => {
  const sanitized = sanitizeMarkdown("<script>alert(1)</script><b>Hi</b>");
  assert.equal(sanitized, "Hi");
});

test("validateCanvasDoc rejects unknown block types", () => {
  const res = validateCanvasDoc({ ...baseDoc, blocks: [{ type: "unknown", data: {}, meta: { id: "x", order: 1 } }] });
  assert.equal(res.ok, false);
});

test("validateCanvasDoc truncates markdown", () => {
  const longText = "a".repeat(60000);
  const res = validateCanvasDoc({
    ...baseDoc,
    blocks: [
      { type: "markdown", data: { text: longText, allowHtml: false }, meta: { id: "block:long", order: 1 } },
    ],
  });
  assert.equal(res.ok, true);
  const markdown = res.doc.blocks.find((block) => block.type === "markdown");
  assert.ok(markdown.data.text.length <= 50000);
  const notice = res.doc.blocks.find((block) => block.type === "notice");
  assert.ok(notice);
});

test("validateCanvasDoc truncates diff", () => {
  const longText = "b".repeat(200001);
  const res = validateCanvasDoc({
    ...baseDoc,
    blocks: [
      { type: "diff", data: { before: longText, after: longText }, meta: { id: "block:diff", order: 1 } },
    ],
  });
  assert.equal(res.ok, true);
  const notice = res.doc.blocks.find((block) => block.type === "notice");
  assert.ok(notice);
});
