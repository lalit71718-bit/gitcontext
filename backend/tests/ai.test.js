import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

// A stand-in AI service, so these tests need no Python, database or API key
const calls = [];
let reply = { status: 200, body: {} };
const fake = http.createServer((request, response) => {
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    calls.push({ method: request.method, url: request.url, key: request.headers["x-service-key"], body });
    response.writeHead(reply.status, { "Content-Type": "application/json" });
    response.end(reply.status === 204 ? undefined : JSON.stringify(reply.body));
  });
});

let ai;
let chat;
let repositories;
let db;
before(async () => {
  await new Promise((resolve) => fake.listen(0, resolve));
  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://test:test@localhost:5432/test",
    JWT_SECRET: "test-only-jwt-secret-0123456789abcdef",
    ENCRYPTION_KEY: "test-only-encryption-key-0123456789ab",
    AI_SERVICE_URL: `http://localhost:${fake.address().port}`,
    AI_SERVICE_KEY: "test-only-service-key",
  });
  ai = await import("../src/services/ai.service.js");
  chat = await import("../src/services/chat.service.js");
  repositories = await import("../src/services/repository.service.js");
  ({ db } = await import("../src/config/db.js"));
});
after(() => fake.close());

// Replaces database tables with simple fakes
function fakeDatabase(repository) {
  const saved = [];
  const removed = [];
  const tables = {
    conversation: { findFirst: async () => ({ id: "c1", repositoryId: "r1" }), update: async () => ({}) },
    repository: { findFirst: async () => repository, delete: async () => removed.push(repository.id) },
    message: {
      create: async ({ data }) => (saved.push(data), data),
      // newest first, as the real query asks
      findMany: async () => [{ role: "ASSISTANT", content: "In auth.js" }, { role: "USER", content: "Where is login?" }],
    },
    $transaction: async (steps) => Promise.all(steps),
  };
  for (const [name, value] of Object.entries(tables)) Object.defineProperty(db, name, { value, configurable: true });
  return { saved, removed };
}

test("the service key and files are sent", async () => {
  reply = { status: 200, body: { files: 1, chunks: 1 } };
  await ai.indexFiles("r1", [{ path: "a.js", content: "x" }]);
  const call = calls.at(-1);
  assert.equal(call.url, "/index/files");
  assert.equal(call.key, "test-only-service-key");
  assert.deepEqual(JSON.parse(call.body), { repo_id: "r1", files: [{ path: "a.js", content: "x" }] });
});

test("answers and sources are saved", async () => {
  const { saved } = fakeDatabase({ id: "r1", lastIndexedAt: new Date() });
  reply = { status: 200, body: { answer: "In auth.js [1]", sources: [{ number: 1, path: "auth.js" }] } };
  const result = await chat.sendMessage("u1", "c1", "Where is login?");
  assert.equal(result.answer.content, "In auth.js [1]");
  assert.equal(result.answer.sources[0].path, "auth.js");
  assert.ok(result.answer.createdAt > result.question.createdAt);
  assert.equal(saved.length, 2);
});

test("nothing is saved when the AI service fails", async () => {
  const { saved } = fakeDatabase({ id: "r1", lastIndexedAt: new Date() });
  reply = { status: 503, body: { detail: "Claude is not configured" } };
  await assert.rejects(chat.sendMessage("u1", "c1", "hi"), { status: 503, message: "Claude is not configured" });
  reply = { status: 500, body: { detail: "internal detail" } };
  await assert.rejects(chat.sendMessage("u1", "c1", "hi"), { status: 502, message: "AI service request failed" });
  assert.equal(saved.length, 0);
});

test("earlier messages are sent in order with a follow-up", async () => {
  fakeDatabase({ id: "r1", lastIndexedAt: new Date() });
  reply = { status: 200, body: { answer: "More detail", sources: [] } };
  await chat.sendMessage("u1", "c1", "Explain it more");
  const sent = JSON.parse(calls.at(-1).body);
  assert.deepEqual(sent.history.map((message) => message.role), ["USER", "ASSISTANT"]);
  assert.equal(sent.activity, "");
});

test("a review is saved as a question and an answer", async () => {
  const { saved } = fakeDatabase({ id: "r1", lastIndexedAt: new Date() });
  reply = { status: 200, body: { report: "# Code review", reviewed: 1, total: 1 } };
  const result = await chat.reviewConversation("u1", "c1");
  assert.equal(calls.at(-1).url, "/review");
  assert.equal(result.answer.content, "# Code review");
  assert.equal(saved.length, 2);
});

test("questions need an indexed repository", async () => {
  fakeDatabase({ id: "r1", lastIndexedAt: null });
  await assert.rejects(chat.sendMessage("u1", "c1", "hi"), { status: 409 });
});

test("a repository is kept if its index cannot be removed", async () => {
  const { removed } = fakeDatabase({ id: "r1", status: "READY" });
  reply = { status: 500, body: {} };
  await assert.rejects(repositories.deleteRepository("u1", "r1"), { status: 502 });
  assert.equal(removed.length, 0);
  reply = { status: 204 };
  await repositories.deleteRepository("u1", "r1");
  assert.deepEqual(removed, ["r1"]);
});

test("a user cannot read the analysis of someone else's repository", async () => {
  fakeDatabase(null); // the lookup by user finds nothing
  const before = calls.length;
  await assert.rejects(repositories.getAnalysis("intruder", "r1"), { status: 404 });
  assert.equal(calls.length, before);
});

test("the analysis comes from the AI service", async () => {
  fakeDatabase({ id: "r1" });
  reply = { status: 200, body: { built: false } };
  assert.deepEqual(await repositories.getAnalysis("u1", "r1"), { built: false });
  assert.equal(calls.at(-1).url, "/repositories/r1/graph");
});

test("file contents are fetched and binary files skipped", async () => {
  const { fetchContents } = await import("../src/services/content.service.js");
  const blobs = { one: Buffer.from("const a = 1;"), two: Buffer.from([0, 1, 2]) };
  const request = async (token, path) => ({ content: blobs[path.split("/").at(-1)].toString("base64") });
  const files = [{ path: "a.js", sha: "one" }, { path: "b.js", sha: "two" }];
  assert.deepEqual(await fetchContents("t", "/repos/o/n", files, request), [{ path: "a.js", content: "const a = 1;" }]);
});
