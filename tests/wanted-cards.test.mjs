import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { copiesToFind, wantedCards } from "../app/collection/wanted.ts";

const entry = (image, count, workCode = "EVA") => ({ card: { cardNo: image, image, name: image }, count, updatedAt: "2026-12-23T00:00:00.000Z", workCode, workName: workCode });
const list = (...entries) => Object.fromEntries(entries.map((item) => [item.card.image, item]));

test("copies bought no longer have to be found", () => {
  const wanted = list(entry("a", 3), entry("b", 1), entry("c", 1, "AAA"));
  const owned = list(entry("a", 1), entry("b", 1));
  assert.equal(copiesToFind({ image: "a" }, wanted, owned), 2);
  assert.equal(copiesToFind({ image: "b" }, wanted, owned), 0);
  assert.equal(copiesToFind({ image: "x" }, wanted, owned), 0);
  assert.deepEqual(wantedCards(wanted, owned).map((item) => [item.card.image, item.count]), [["c", 1], ["a", 2]]);
  // Giving the copy away again makes it wanted again.
  assert.equal(copiesToFind({ image: "b" }, wanted, {}), 1);
});

/** The part of the D1 interface that the storage uses, on a database in memory. */
function memoryDatabase() {
  const database = new DatabaseSync(":memory:");
  const prepare = (sql, values = []) => ({
    all: async () => ({ results: database.prepare(sql).all(...values) }),
    bind: (...next) => prepare(sql, next),
    run: async () => database.prepare(sql).run(...values),
  });
  return { batch: (statements) => Promise.all(statements.map((statement) => statement.run())), prepare };
}

test("wanted and owned cards are stored apart", async (t) => {
  globalThis.__UPTCG_DB__ = memoryDatabase();
  t.after(() => { delete globalThis.__UPTCG_DB__; });
  const { default: worker } = await import(new URL("../dist/server/index.js", import.meta.url).href);
  const call = async (path, method = "GET", body) => {
    const response = await worker.fetch(
      new Request(`http://localhost${path}`, { body: body && JSON.stringify(body), headers: { "content-type": "application/json" }, method }),
      { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
      { waitUntil() {}, passThroughOnException() {} },
    );
    return { body: await response.json(), status: response.status };
  };
  const counts = async (path) => Object.fromEntries(Object.entries((await call(path)).body.entries).map(([key, item]) => [key, item.count]));

  assert.equal((await call("/api/wanted", "PUT", { entry: entry("a", 2), key: "a" })).status, 200);
  assert.equal((await call("/api/collection", "PUT", { entry: entry("a", 1), key: "a" })).status, 200);
  assert.deepEqual(await counts("/api/wanted"), { a: 2 });
  assert.deepEqual(await counts("/api/collection"), { a: 1 });
  assert.equal((await call("/api/wanted", "PUT", { entry: entry("a", 0), key: "a" })).status, 400);
  assert.equal((await call("/api/wanted", "POST", { entries: list(entry("a", 4), entry("b", 1)) })).status, 200);
  assert.deepEqual(await counts("/api/wanted"), { a: 4, b: 1 });
  assert.equal((await call("/api/wanted", "PUT", { entry: null, key: "a" })).status, 200);
  assert.deepEqual(await counts("/api/wanted"), { b: 1 });
  assert.deepEqual(await counts("/api/collection"), { a: 1 });
});
