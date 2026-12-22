import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");

test("the image contains every script the server needs", async () => {
  const dockerfile = await read("Dockerfile");
  const needed = new Set(["start-container.mjs", "serve-local.mjs", "sync-ua-cards.mjs"]);
  // A set also visits what is added while it is walked through.
  for (const script of needed) {
    const source = await read(`scripts/${script}`);
    for (const [, name] of source.matchAll(/from "\.\/([\w-]+\.mjs)"|import\("\.\/([\w-]+\.mjs)"\)/g)) if (name) needed.add(name);
    assert.ok(dockerfile.includes(`scripts/${script} ./scripts/${script}`), `${script} is missing from the Dockerfile`);
  }
  assert.ok(needed.has("action-points.mjs"));
});
