import assert from "node:assert/strict";
import test from "node:test";
import { createQueue } from "../app/prices/request-queue.ts";

test("prices are requested a few at a time and a failure frees its place", async () => {
  const run = createQueue(2);
  const started = [];
  let running = 0;
  let most = 0;
  const task = (name, fails) => run(async () => {
    started.push(name);
    most = Math.max(most, running += 1);
    await new Promise((resolve) => { setTimeout(resolve, 5); });
    running -= 1;
    if (fails) throw new Error(name);
    return name;
  });
  const results = await Promise.allSettled([task("a", true), task("b"), task("c", true), task("d"), task("e")]);
  assert.deepEqual(results.map((result) => result.status), ["rejected", "fulfilled", "rejected", "fulfilled", "fulfilled"]);
  assert.deepEqual(started, ["a", "b", "c", "d", "e"]);
  assert.equal(most, 2);
  assert.equal(await task("f"), "f");
});
