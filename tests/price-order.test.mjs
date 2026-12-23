import assert from "node:assert/strict";
import test from "node:test";
import { orderByPrice } from "../app/prices/price-order.ts";

const cards = [["a", 300], ["b", null], ["c", 80], ["d", 300], ["e", undefined], ["f", 12000], ["g", 0]];
const names = (order) => orderByPrice(cards, order, ([, price]) => price).map(([name]) => name).join("");

test("cards are sorted by price and equal prices keep their order", () => {
  assert.equal(names("high"), "fadcgbe");
  assert.equal(names("low"), "gcadfbe");
});

test("without a price order the list stays as it is", () => {
  assert.equal(orderByPrice(cards, "none", () => assert.fail("no price is needed")), cards);
  assert.equal(names("none"), "abcdefg");
});
