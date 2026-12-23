import assert from "node:assert/strict";
import test from "node:test";
import { cardCost, cardColor, hasColor } from "../app/cards/card-search.ts";
import { deckColors } from "../app/decks/deck-colors.ts";

const card = (needEnergy) => ({ needEnergy });
const anyColor = card("赤／青／黄／緑／紫4");

test("cards of every color belong under each color", () => {
  assert.equal(cardColor(card("青3")), "青");
  assert.equal(cardColor(card("緑-")), "緑");
  assert.equal(cardColor(card(undefined)), "");
  assert.equal(cardColor(anyColor), "全");
  assert.equal(cardCost(anyColor), 4);
  assert.equal(hasColor(anyColor, "黄"), true);
  assert.equal(hasColor(card("青3"), "青"), true);
  assert.equal(hasColor(card("青3"), "黄"), false);
  assert.equal(hasColor(card("アクションポイント"), "黄"), false);
});

test("a mixed deck lists its colors, the main one first", () => {
  assert.deepEqual(deckColors([]), []);
  assert.deepEqual(deckColors([{ card: card("赤2"), count: 4 }, { card: card("赤-"), count: 2 }]), [{ code: "赤", count: 6 }]);
  assert.deepEqual(
    deckColors([{ card: anyColor, count: 4 }, { card: card("赤2"), count: 1 }, { card: card("青3"), count: 2 }, { card: card("アクションポイント"), count: 3 }]),
    [{ code: "青", count: 2 }, { code: "赤", count: 1 }, { code: "全", count: 4 }],
  );
});
