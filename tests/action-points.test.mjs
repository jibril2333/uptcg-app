import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createActionPointList } from "../scripts/action-points.mjs";
import { createCardList } from "../scripts/card-list.mjs";

test("action point cards are gathered from every readable product", async (context) => {
  const cardAssetRoot = await mkdtemp(path.join(tmpdir(), "uptcg-ap-"));
  context.after(() => rm(cardAssetRoot, { force: true, recursive: true }));
  const write = async (key, cards) => {
    await mkdir(path.join(cardAssetRoot, key), { recursive: true });
    await writeFile(path.join(cardAssetRoot, key, "data.json"), JSON.stringify({ cards }));
  };
  const card = (image, category) => ({ category, image });
  await write("aaa", [card("/cards/aaa/1.png", "キャラクター"), card("/cards/aaa/ap1.png", "アクションポイント")]);
  await write("bbb", [card("/cards/bbb/ap1.png", "アクションポイント"), card("/cards/aaa/ap1.png", "アクションポイント")]);
  const product = (key, workCode) => ({ dataUrl: `/cards/${key}/data.json`, workCode });
  let catalog = { series: [product("aaa", "AAA"), product("bbb", "BBB"), product("missing", "CCC")] };
  const list = createActionPointList(createCardList({ cardAssetRoot, getCatalog: () => catalog }));

  const items = await list();
  assert.deepEqual(items.map((item) => item.card.image), ["/cards/aaa/ap1.png", "/cards/bbb/ap1.png"]);
  assert.equal(await list(), items, "the list is read once");
  catalog = { series: [product("bbb", "BBB")] };
  assert.equal((await list())[0].workCode, "BBB");
  assert.notEqual(await list(), items, "a new catalogue is read again");
});
