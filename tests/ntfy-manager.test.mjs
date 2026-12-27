import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createNtfyManager } from "../scripts/ntfy-manager.mjs";

test("ntfy settings persist securely and publish with bearer authentication", async (t) => {
  const cardDataRoot = await mkdtemp(path.join(os.tmpdir(), "uptcg-ntfy-"));
  t.after(() => rm(cardDataRoot, { force: true, recursive: true }));
  const requests = [];
  const manager = createNtfyManager({
    cardDataRoot,
    fetchImpl: async (url, init) => {
      requests.push({ init, url });
      return new Response("{}", { status: 200 });
    },
    now: () => new Date("2026-08-02T12:00:00.000Z"),
  });
  await manager.initialize();
  const configured = await manager.configure({
    enabled: true,
    serverUrl: "https://notify.example.com/",
    token: "tk_secret",
    topic: "uptcg-alerts",
  });
  assert.equal(configured.enabled, true);
  assert.equal(configured.hasToken, true);
  assert.equal(Object.hasOwn(configured, "token"), false, "the API view must never expose the token");

  await manager.sendTest();
  assert.equal(requests[0].url, "https://notify.example.com");
  assert.equal(requests[0].init.headers.authorization, "Bearer tk_secret");
  assert.equal(requests[0].init.headers["content-type"], "application/json; charset=utf-8");
  assert.deepEqual(JSON.parse(requests[0].init.body), {
    message: "通知设置有效",
    priority: 3,
    tags: ["flower_playing_cards"],
    title: "UA Deck · 测试通知",
    topic: "uptcg-alerts",
  });
  await manager.notifyCardUpdate({
    added: [
      { count: 128, isNew: true, products: ["UA60BT"], title: "新作のタイトル", workCode: "ZZZ" },
      { count: 14, isNew: false, products: ["UA44BT", "PR"], title: "ヱヴァンゲリヲン新劇場版", workCode: "EVA" },
    ],
    status: "success",
  });
  assert.deepEqual(JSON.parse(requests[1].init.body), {
    message: "新作のタイトル 新作品 UA60BT +128\n新世紀福音戰士 UA44BT PR +14",
    priority: 3,
    tags: ["flower_playing_cards"],
    title: "UA Deck · 新卡 142 张",
    topic: "uptcg-alerts",
  });
  await manager.notifyCardUpdate({
    added: Array.from({ length: 10 }, (_, index) => ({ count: 1, isNew: false, products: ["PR"], title: `作品${index}`, workCode: `Z${index}` })),
    status: "success",
  });
  const long = JSON.parse(requests[2].init.body).message.split("\n");
  assert.equal(long.length, 9);
  assert.equal(long.at(-1), "另有 2 个作品");
  await manager.notifyCardUpdate({ error: "UA25BT 读取失败：官网返回 HTTP 503", status: "failure" });
  assert.deepEqual(JSON.parse(requests[3].init.body), {
    message: "UA25BT 读取失败：官网返回 HTTP 503",
    priority: 4,
    tags: ["flower_playing_cards", "warning"],
    title: "UA Deck · 卡表更新失败",
    topic: "uptcg-alerts",
  });
  assert.equal(manager.publicSettings().lastSentAt, "2026-08-02T12:00:00.000Z");

  const saved = JSON.parse(await readFile(path.join(cardDataRoot, "ntfy-settings.json"), "utf8"));
  assert.equal(saved.token, "tk_secret");
});

test("ntfy notifications can be disabled and reject unsafe server URLs", async (t) => {
  const cardDataRoot = await mkdtemp(path.join(os.tmpdir(), "uptcg-ntfy-disabled-"));
  t.after(() => rm(cardDataRoot, { force: true, recursive: true }));
  let calls = 0;
  const manager = createNtfyManager({
    cardDataRoot,
    fetchImpl: async () => { calls += 1; return new Response("{}", { status: 200 }); },
  });
  await manager.initialize();
  await manager.configure({ enabled: false, serverUrl: "https://ntfy.sh", topic: "uptcg" });
  await manager.notifyCardUpdate({ added: [{ count: 1, isNew: false, products: ["PR"], workCode: "EVA" }], status: "success" });
  assert.equal(calls, 0);
  await assert.rejects(
    manager.configure({ enabled: true, serverUrl: "http://ntfy.example.com", topic: "uptcg" }),
    /必须使用 HTTPS/,
  );
});
