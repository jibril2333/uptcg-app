import assert from "node:assert/strict";
import test from "node:test";
import { differs, draftIds, keepDraft, loadDraft } from "../app/decks/deck-draft.ts";

const values = new Map();
globalThis.window = { localStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) } };

const item = (image, count) => ({ card: { image }, count });
const draft = (overrides = {}) => ({ basedOn: null, cards: [item("a", 1)], name: "牌组", seriesCode: "EVA", ...overrides });

test("changes are kept per deck until they are given up", () => {
  keepDraft("", draft());
  keepDraft("deck-1", draft({ basedOn: "2026-07-15T10:00:00.000Z", name: "修改" }));
  assert.equal(loadDraft("").name, "牌组");
  assert.equal(loadDraft("deck-1").name, "修改");
  assert.equal(loadDraft("deck-2"), null);
  assert.deepEqual(draftIds(), ["deck-1"], "a new deck is not among the saved ones");
  keepDraft("deck-1", null);
  assert.equal(loadDraft("deck-1"), null);
  assert.equal(loadDraft("").name, "牌组");
});

test("unreadable drafts are left out", () => {
  values.set("uptcg-deck-drafts-v1", "[1]");
  assert.deepEqual(draftIds(), []);
  values.set("uptcg-deck-drafts-v1", "{\"deck-1\":{\"name\":1}}");
  assert.equal(loadDraft("deck-1"), null);
});

test("a deck differs by its name, its cards and their copies, not by their order", () => {
  const saved = { cards: [item("a", 1), item("b", 2)], name: "牌组" };
  assert.equal(differs({ cards: [item("b", 2), item("a", 1)], name: "牌组" }, saved), false);
  assert.equal(differs({ ...saved, name: "改名" }, saved), true);
  assert.equal(differs({ ...saved, cards: [item("a", 1), item("b", 1)] }, saved), true);
  assert.equal(differs({ ...saved, cards: [item("a", 1), item("c", 2)] }, saved), true);
  assert.equal(differs({ ...saved, cards: [item("a", 1)] }, saved), true);
});
