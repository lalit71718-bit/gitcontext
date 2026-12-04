import { test } from "node:test";
import assert from "node:assert/strict";

Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://test:test@localhost:5432/test",
  JWT_SECRET: "test-only-jwt-secret-0123456789abcdef",
  ENCRYPTION_KEY: "test-only-encryption-key-0123456789ab",
});
const { formatActivity, wantsActivity } = await import("../src/services/activity.service.js");

test("history questions are recognised", () => {
  assert.equal(wantsActivity("What changed in the last commit?"), true);
  assert.equal(wantsActivity("List the open pull requests"), true);
  assert.equal(wantsActivity("Where is login handled?"), false);
});

test("secret files are named but their changes are not sent", () => {
  const commit = { sha: "abcdef123456", date: "2026-01-02T00:00:00Z", author: "Dev", message: "Update\nbody" };
  const files = [
    { filename: ".env", status: "modified", additions: 1, deletions: 1, patch: "+PASSWORD=hidden-value" },
    { filename: "src/app.js", status: "modified", additions: 1, deletions: 0, patch: "+const visible = 1;" },
  ];
  const text = formatActivity([commit], { ...commit, files }, []);
  assert.match(text, /abcdef1 2026-01-02 Dev: Update/);
  assert.match(text, /const visible/);
  assert.doesNotMatch(text, /hidden-value/);
});
