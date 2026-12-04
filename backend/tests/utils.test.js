import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { decrypt, encrypt, isValidSignature } from "../src/utils/crypto.js";
import { isIndexableFile } from "../src/utils/fileFilter.js";

test("encrypted values can be read back only with the right key", () => {
  const payload = encrypt("sample-value", "key-one");
  assert.equal(decrypt(payload, "key-one"), "sample-value");
  assert.throws(() => decrypt(payload, "key-two"));
});

test("webhook signatures are verified", () => {
  const body = Buffer.from("{}");
  const good = `sha256=${createHmac("sha256", "hook").update(body).digest("hex")}`;
  assert.equal(isValidSignature(body, good, "hook"), true);
  assert.equal(isValidSignature(body, "sha256=bad", "hook"), false);
  assert.equal(isValidSignature(body, undefined, "hook"), false);
});

test("secret and generated files are not indexed", () => {
  assert.equal(isIndexableFile("src/app.js"), true);
  assert.equal(isIndexableFile(".env"), false);
  assert.equal(isIndexableFile("config/.env.production"), false);
  assert.equal(isIndexableFile("node_modules/x/index.js"), false);
  assert.equal(isIndexableFile("big.js", 10_000_000), false);
});
