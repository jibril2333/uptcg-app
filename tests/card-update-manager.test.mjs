import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createCardUpdateManager, runOfficialSync } from "../scripts/card-update-manager.mjs";

test("card updater persists automatic checks and hot-loads newly discovered works", async (t) => {
  const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "uptcg-card-update-"));
  t.after(() => rm(temporaryRoot, { force: true, recursive: true }));
  const cardDataRoot = path.join(temporaryRoot, "card-data");
  const cardAssetRoot = path.join(temporaryRoot, "card-assets");
  await Promise.all([
    mkdir(cardDataRoot, { recursive: true }),
    mkdir(cardAssetRoot, { recursive: true }),
  ]);

  let currentTime = new Date("2026-08-02T00:00:00.000Z");
  let catalog = {
    series: [
      { cardCount: 1, productKey: "ua01bt", setCode: "UA01BT", workCode: "OLD", workTitle: "旧作" },
      { cardCount: 5, productKey: "promo-old", setCode: "PR", workCode: "OLD", workTitle: "旧作" },
      { cardCount: 2, productKey: "ua02bt", setCode: "UA02BT", workCode: "LES", workTitle: "減る" },
    ],
    syncedAt: currentTime.toISOString(),
  };
  const notifications = [];
  await writeFile(path.join(cardDataRoot, "catalog.json"), JSON.stringify(catalog));

  const manager = createCardUpdateManager({
    cardAssetRoot,
    cardDataRoot,
    getCatalog: () => catalog,
    now: () => currentTime,
    notify: async (event) => { notifications.push(event); },
    onCatalogUpdated: (next) => { catalog = next; },
    root: temporaryRoot,
    runSync: async () => {
      currentTime = new Date(currentTime.getTime() + 10 * 60 * 1000);
      await writeFile(path.join(cardDataRoot, "catalog.json"), JSON.stringify({
        series: [
          { cardCount: 1, productKey: "ua01bt", setCode: "UA01BT", workCode: "OLD", workTitle: "旧作" },
          { cardCount: 6, productKey: "promo-old", setCode: "PR", workCode: "OLD", workTitle: "旧作" },
          { cardCount: 1, productKey: "ua02bt", setCode: "UA02BT", workCode: "LES", workTitle: "減る" },
          { cardCount: 3, productKey: "ua60bt", setCode: "UA60BT", workCode: "NEW", workTitle: "新作" },
        ],
        syncedAt: currentTime.toISOString(),
      }));
    },
    scheduler: false,
  });
  await manager.initialize();

  const automatic = await manager.setAutoUpdate({
    enabled: true,
    intervalHours: 12,
    scheduleTime: "18:30",
  });
  assert.equal(automatic.autoUpdate, true);
  assert.equal(automatic.intervalHours, 12);
  assert.equal(automatic.scheduleTime, "18:30");
  assert.equal(automatic.nextCheckAt, "2026-08-02T09:30:00.000Z");
  assert.equal(manager.startUpdate("manual"), true);
  assert.equal(manager.startUpdate("manual"), false, "a second sync cannot run concurrently");
  await manager.waitForIdle();

  const status = manager.status();
  assert.equal(status.isRunning, false);
  assert.equal(status.lastSuccessAt, "2026-08-02T00:10:00.000Z");
  assert.equal(status.nextCheckAt, "2026-08-02T09:30:00.000Z");
  assert.deepEqual(status.catalog, {
    cardCount: 11,
    productCount: 4,
    syncedAt: "2026-08-02T00:10:00.000Z",
    workCount: 3,
  });
  assert.equal(catalog.series.at(-1).workCode, "NEW");
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].status, "success");
  assert.deepEqual(notifications[0].added, [
    { count: 3, isNew: true, products: ["UA60BT"], title: "新作", workCode: "NEW" },
    { count: 1, isNew: false, products: ["PR"], title: "旧作", workCode: "OLD" },
  ], "a work that lost cards is not news");

  currentTime = new Date("2026-08-02T00:20:00.000Z");
  assert.equal(manager.startUpdate("manual"), true);
  await manager.waitForIdle();
  assert.equal(notifications.length, 1, "an update without new cards must stay silent");

  const savedSettings = JSON.parse(await readFile(path.join(cardDataRoot, "update-settings.json"), "utf8"));
  assert.equal(savedSettings.autoUpdate, true);
  assert.equal(savedSettings.intervalHours, 12);
  assert.equal(savedSettings.scheduleTime, "18:30");
  const completion = JSON.parse(await readFile(path.join(cardDataRoot, ".sync-complete.json"), "utf8"));
  assert.equal(completion.productCount, 4);
  manager.close();
});

test("card updater reports failure without replacing the existing catalog", async (t) => {
  const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "uptcg-card-update-failure-"));
  t.after(() => rm(temporaryRoot, { force: true, recursive: true }));
  const cardDataRoot = path.join(temporaryRoot, "card-data");
  await mkdir(cardDataRoot, { recursive: true });
  const catalog = { series: [{ cardCount: 2, productKey: "safe", workCode: "SAFE" }] };
  const notifications = [];
  await writeFile(path.join(cardDataRoot, "catalog.json"), JSON.stringify(catalog));

  const manager = createCardUpdateManager({
    cardAssetRoot: path.join(temporaryRoot, "card-assets"),
    cardDataRoot,
    getCatalog: () => catalog,
    notify: async (event) => { notifications.push(event); },
    root: temporaryRoot,
    runSync: async () => { throw new Error("official site unavailable"); },
    scheduler: false,
  });
  await manager.initialize();
  assert.equal(manager.startUpdate(), true);
  await manager.waitForIdle();
  assert.match(manager.status().lastError, /official site unavailable/);
  assert.equal(manager.status().catalog.cardCount, 2);
  assert.equal(notifications[0].status, "failure");
  assert.match(notifications[0].error, /official site unavailable/);
  manager.close();
});

test("a failed sync names the products and the reason", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "uptcg-card-update-reason-"));
  const isMissing = new Set(["570101", "570901"]);
  let isDown = false;
  const official = createServer((request, response) => {
    const series = new URL(request.url, "http://localhost").searchParams.get("series");
    if (isDown || !series || isMissing.has(series)) response.statusCode = isDown || series ? 503 : 200;
    const options = [...isMissing].map((id) => `<option value="${id}">商品 ${id}</option>`).join("");
    response.end(`<select name="series">${options}</select>`);
  });
  await new Promise((resolve) => { official.listen(0, "127.0.0.1", resolve); });
  const origin = process.env.UPTCG_OFFICIAL_ORIGIN;
  process.env.UPTCG_OFFICIAL_ORIGIN = `http://127.0.0.1:${official.address().port}`;
  t.after(async () => {
    if (origin === undefined) delete process.env.UPTCG_OFFICIAL_ORIGIN;
    else process.env.UPTCG_OFFICIAL_ORIGIN = origin;
    official.close();
    await rm(root, { force: true, recursive: true });
  });
  const cardDataRoot = path.join(root, "card-data");
  await mkdir(cardDataRoot);
  await writeFile(path.join(cardDataRoot, "catalog.json"), JSON.stringify({
    series: [{ cardCount: 1, productKey: "ua01bt", seriesId: "570101", setCode: "UA01BT", workCode: "OLD" }],
  }));
  const sync = () => runOfficialSync({
    cardAssetRoot: path.join(root, "card-assets"),
    cardDataRoot,
    root: fileURLToPath(new URL("..", import.meta.url)),
  });
  await assert.rejects(sync(), { message: "UA01BT、PR 读取失败：官网返回 HTTP 503" });
  isDown = true;
  await assert.rejects(sync(), { message: "产品列表读取失败：官网返回 HTTP 503" });
  await new Promise((resolve) => { official.close(resolve); });
  await assert.rejects(sync(), { message: "产品列表读取失败：官网无法连接" });
});
