import { before, test } from "node:test";
import assert from "node:assert/strict";

let oauth;
let accounts;
let db;
before(async () => {
  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://test:test@localhost:5432/test",
    JWT_SECRET: "test-only-jwt-secret-0123456789abcdef",
    ENCRYPTION_KEY: "test-only-encryption-key-0123456789ab",
    GITHUB_CLIENT_ID: "test-client",
    GITHUB_CLIENT_SECRET: "test-only-value",
  });
  oauth = await import("../src/services/oauth.service.js");
  accounts = await import("../src/services/account.service.js");
  ({ db } = await import("../src/config/db.js"));
});

function fakeDatabase(existing) {
  const actions = [];
  const record = (name, result) => async (args) => (actions.push(name), result ?? args.data);
  const tables = {
    user: {
      findUnique: async ({ where }) => (where.email && existing?.email === where.email ? existing : null),
      create: record("user.create", { id: "new" }),
      update: async ({ data }) => (actions.push("user.update"), { ...existing, ...data }),
    },
    githubAccount: { findUnique: async () => null, create: record("github.create"), deleteMany: record("github.delete") },
    refreshToken: { updateMany: record("sessions.revoke") },
  };
  for (const [name, value] of Object.entries(tables)) Object.defineProperty(db, name, { value, configurable: true });
  return actions;
}

test("the login address carries a signed state", () => {
  const { url, state, verifier } = oauth.startLogin("github");
  assert.equal(new URL(url).searchParams.get("state"), state);
  assert.ok(!url.includes(verifier));
});

test("a login cannot be finished with another browser's secret", async () => {
  const { state } = oauth.startLogin("github");
  await assert.rejects(oauth.finishLogin("github", { code: "x", state, verifier: "wrong" }), { status: 403 });
  await assert.rejects(oauth.finishLogin("google", { code: "x", state, verifier: "wrong" }), { status: 400 });
});

test("a new Google user gets an account", async () => {
  const actions = fakeDatabase(null);
  await accounts.findOrCreateGoogleUser({ id: "g1", email: "a@example.test", name: "A" });
  assert.deepEqual(actions, ["user.create"]);
});

test("claiming an old password account removes old sessions and links", async () => {
  const actions = fakeDatabase({ id: "u1", email: "a@example.test", passwordHash: "old", github: { githubId: "other" } });
  await accounts.findOrCreateGithubUser({ id: "h1", email: "a@example.test", name: "A" }, {});
  assert.deepEqual(actions, ["sessions.revoke", "github.delete", "user.update", "github.create"]);
});

test("a second GitHub account cannot take over an email", async () => {
  fakeDatabase({ id: "u1", email: "a@example.test", passwordHash: null, github: { githubId: "first" } });
  await assert.rejects(accounts.findOrCreateGithubUser({ id: "h2", email: "a@example.test", name: "A" }, {}), { status: 409 });
});
