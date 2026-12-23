import assert from "node:assert/strict";
import test from "node:test";
import { scrollChange } from "../app/components/keep-place.ts";

test("a card stays at its distance from the bar when the columns change", () => {
  // The card was 40px below the bar and is now 900px further down.
  assert.equal(scrollChange({ offset: 40 }, 1045, 105), 900);
  assert.equal(scrollChange({ offset: 40 }, 145, 105), 0);
});

test("a card that began beneath the bar comes into full view", () => {
  assert.equal(scrollChange({ offset: -60 }, 105, 105), -10);
  assert.equal(scrollChange({ offset: 0 }, 115, 105), 0);
});
