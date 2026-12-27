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
    for (const [, file] of source.matchAll(/from "\.\.\/(app\/[\w/-]+\.ts)"/g)) {
      assert.ok(dockerfile.includes(`${file} ./${file}`), `${file} is missing from the Dockerfile`);
      assert.doesNotMatch(await read(file), /^import /m, `${file} needs files that the image does not contain`);
    }
  }
  assert.ok(needed.has("action-points.mjs"));
});

test("a dashboard shows the name and the icon of the site", async () => {
  const [dockerfile, site, compose] = await Promise.all(["Dockerfile", "app/site.ts", "compose.yaml"].map(read));
  assert.equal(dockerfile.match(/homepage\.name="([^"]+)"/)?.[1], site.match(/SITE_NAME = "([^"]+)"/)?.[1]);
  const label = dockerfile.match(/homepage\.icon="https:\/\/cdn\.jsdelivr\.net\/gh\/jibril2333\/uptcg-app@main\/public([^"]+)"/)?.[1];
  assert.equal(label, site.match(/SITE_ICON = "([^"]+)"/)?.[1]);
  // A label of the container would hide the one of the image.
  assert.doesNotMatch(compose, /homepage\.(?:group|name|icon)/);
});
