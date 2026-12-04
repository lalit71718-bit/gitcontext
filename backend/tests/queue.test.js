import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { createInlineRunner } from "../src/queues/inline.runner.js";

test("inline jobs run one at a time and survive a failure", async (t) => {
  t.mock.method(console, "error", () => {});
  const events = [];
  let finish;
  const done = new Promise((resolve) => (finish = resolve));
  const run = createInlineRunner(async (id) => {
    events.push(`start ${id}`);
    await sleep(5);
    events.push(`end ${id}`);
    if (id === "a") throw new Error("boom");
    finish();
  });

  run("a");
  run("b");
  assert.deepEqual(events, []); // the caller does not wait for the job
  await done;
  assert.deepEqual(events, ["start a", "end a", "start b", "end b"]);
});
