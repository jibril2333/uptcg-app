import assert from "node:assert/strict";
import test from "node:test";
import { filterOptions, isFiltering, matchesFilter, NO_FILTER } from "../app/cards/card-filter.ts";

const card = (overrides) => ({
  cardNo: "UA44BT/EVA-1-001",
  category: "キャラクター",
  imageFileName: "UA44BT_EVA-1-001.png",
  name: "綾波 レイ",
  needEnergy: "黄3",
  rarity: "C",
  trigger: "[ドロー]カードを1枚引く。",
  ...overrides,
});
const cards = [
  card(),
  card({ cardNo: "UA44BT/EVA-1-002", needEnergy: "紫10", rarity: "SR★", trigger: "[カラー]このカードを使用する。" }),
  card({ cardNo: "UA44BT/EVA-1-AP01", category: "アクションポイント", needEnergy: "-", rarity: "C", trigger: "-" }),
];
const found = (change) => cards.filter((item) => matchesFilter(item, { ...NO_FILTER, ...change })).map((item) => item.cardNo.slice(-3));

test("cards are narrowed by energy, trigger and color together", () => {
  const options = filterOptions(cards);
  assert.deepEqual(options.energy, ["3", "10"], "in the order of numbers, without cards that are not paid for");
  assert.equal(options.trigger.length, 2);
  assert.deepEqual(found({}), ["001", "002", "P01"]);
  assert.deepEqual(found({ energy: "3" }), ["001"]);
  assert.deepEqual(found({ trigger: options.trigger[1] }).length, 1);
  assert.deepEqual(found({ color: "紫" }), ["002"]);
  assert.deepEqual(found({ color: "紫", energy: "3" }), []);
  assert.deepEqual(found({ parallelOnly: true }), ["002"]);
  assert.deepEqual(found({ query: " eva-1-002 " }), ["002"]);
});

test("any choice counts as filtering", () => {
  assert.equal(isFiltering(NO_FILTER), false);
  assert.equal(isFiltering({ ...NO_FILTER, energy: "0" }), true);
  assert.equal(isFiltering({ ...NO_FILTER, parallelOnly: true }), true);
});
