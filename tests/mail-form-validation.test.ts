import test from "node:test";
import assert from "node:assert/strict";
import { validName, validHeader, validEmail, validMessage, validHttpUrl } from "../src/lib/mailFormValidation.ts";

test("names: international names remain valid, links and controls rejected", () => {
  for (const name of ["Luca Sanna", "Élodie D’Angelo", "李明", "Jean-Luc"]) assert.equal(validName(name), true);
  for (const name of ["", "Chat waiting: https://example.test/a", "www.example.test", "share.google/example", "A\nB", "a".repeat(121)]) assert.equal(validName(name), false);
});
test("mail: reject malformed and multi-recipient inputs", () => {
  assert.equal(validEmail("editor+contact@example.org"), true);
  for (const value of ["a@example.org,b@example.org", "a@example.org\nBcc:x@example.org", "x", "a@b", "a b@example.org"]) assert.equal(validEmail(value), false);
});
test("header and message limits preserve legitimate references", () => {
  assert.equal(validHeader("Editorial proposal"), true);
  assert.equal(validHeader("x".repeat(201)), false);
  assert.equal(validHeader("Title\r\nBcc: x"), false);
  assert.equal(validMessage("Reference: https://example.org\nThank you."), true);
  assert.equal(validMessage("a".repeat(10001)), false);
});
test("collaboration links: HTTP(S) only", () => {
  assert.equal(validHttpUrl("https://example.org/article"), true);
  for (const value of ["javascript:alert(1)", "file:///etc/passwd", "https://user:pass@example.org", "not a URL"]) assert.equal(validHttpUrl(value), false);
});
