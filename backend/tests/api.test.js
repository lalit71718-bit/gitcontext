import { after, before, test } from "node:test";
import assert from "node:assert/strict";

// Dummy settings: these tests never reach a real database
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://test:test@localhost:5432/test",
  JWT_SECRET: "test-only-jwt-secret-0123456789abcdef",
  ENCRYPTION_KEY: "test-only-encryption-key-0123456789ab",
});

let server;
let base;
before(async () => {
  const { default: app } = await import("../src/app.js");
  await new Promise((resolve) => (server = app.listen(0, resolve)));
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server?.close());

const post = (path, body) =>
  fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json" }, body });

test("health check responds", async () => {
  assert.equal((await fetch(`${base}/health`)).status, 200);
});

test("protected routes need a login", async () => {
  for (const path of ["/users/me", "/repositories", "/conversations"]) {
    assert.equal((await fetch(base + path)).status, 401);
  }
});

test("bad input is rejected", async () => {
  assert.equal((await post("/auth/oauth/github/finish", JSON.stringify({ code: "x" }))).status, 400);
  assert.equal((await post("/auth/oauth/other/start", "{}")).status, 400);
  assert.equal((await post("/auth/refresh", "{broken")).status, 400);
});

test("unknown routes return 404", async () => {
  assert.equal((await fetch(`${base}/missing`)).status, 404);
});
