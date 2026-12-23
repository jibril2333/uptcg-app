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

test("a dashboard shows the icon of the browser tab", async () => {
  const [dockerfile, layout, compose] = await Promise.all(["Dockerfile", "app/layout.tsx", "compose.yaml"].map(read));
  const label = dockerfile.match(/homepage\.icon="https:\/\/cdn\.jsdelivr\.net\/gh\/jibril2333\/uptcg-app@main\/public([^"]+)"/)?.[1];
  assert.equal(label, layout.match(/\bicon: "([^"]+)"/)?.[1]);
  // A label of the container would hide the one of the image.
  assert.doesNotMatch(compose, /homepage\.(?:group|name|icon)/);
});
