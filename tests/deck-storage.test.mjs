import assert from "node:assert/strict";
import test from "node:test";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
  };
}

function sampleDeck(overrides = {}) {
  return {
    cards: [],
    color: "red",
    id: "deck-1",
    name: "旧浏览器牌组",
    seriesCode: "EVA",
    seriesName: "新世紀福音戰士",
    updatedAt: "2026-07-15T10:00:00.000Z",
    ...overrides,
  };
}

test("recovers cached decks even when the old migration marker is already set", async () => {
  const cachedDeck = sampleDeck();
  const storage = memoryStorage({
    "uptcg-local-decks-v1": JSON.stringify([cachedDeck]),
    "uptcg-db-decks-migrated-v1": "1",
  });
  const writes = [];

  globalThis.window = { localStorage: storage };
  globalThis.fetch = async (_url, init = {}) => {
    if (init.method === "PUT") {
      writes.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
    return new Response(JSON.stringify({ decks: [] }), { status: 200 });
  };

  const deckStorage = await import(`../app/decks/deck-storage.ts?recovery=${Date.now()}`);
  const decks = await deckStorage.loadDecks();

  assert.deepEqual(decks, [cachedDeck]);
  assert.deepEqual(writes, [{ decks: [cachedDeck] }]);
  assert.equal(storage.getItem("uptcg-db-decks-recovered-v2"), "1");
});

test("keeps the newest copy when cached and database decks share an id", async () => {
  const cachedDeck = sampleDeck();
  const databaseDeck = sampleDeck({
    name: "数据库中的新版牌组",
    updatedAt: "2026-07-16T10:00:00.000Z",
  });
  const storage = memoryStorage({
    "uptcg-local-decks-v1": JSON.stringify([cachedDeck]),
  });
  const writes = [];

  globalThis.window = { localStorage: storage };
  globalThis.fetch = async (_url, init = {}) => {
    if (init.method === "PUT") {
      writes.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
    return new Response(JSON.stringify({ decks: [databaseDeck] }), { status: 200 });
  };

  const deckStorage = await import(`../app/decks/deck-storage.ts?newer=${Date.now()}`);
  const decks = await deckStorage.loadDecks();

  assert.deepEqual(decks, [databaseDeck]);
  assert.deepEqual(writes, []);
});

/** Answers like the server, which holds the decks. */
function deckServer(decks) {
  const server = { decks, isReadable: true, writes: 0 };
  globalThis.window = { localStorage: memoryStorage({ "uptcg-db-decks-recovered-v2": "1" }) };
  globalThis.fetch = async (_url, init = {}) => {
    if (init.method === "PUT") {
      server.writes += 1;
      server.decks = JSON.parse(init.body).decks;
      return Response.json({ ok: true });
    }
    return server.isReadable ? Response.json({ decks: server.decks }) : Response.json({ error: "database_error" }, { status: 500 });
  };
  return server;
}

test("deleting a deck keeps those saved elsewhere since the page was opened", async () => {
  const server = deckServer([sampleDeck(), sampleDeck({ id: "deck-2" })]);
  const { loadDecks, removeDeck } = await import(`../app/decks/deck-storage.ts?remove=${Date.now()}`);
  await loadDecks();
  server.decks = [sampleDeck({ id: "from-the-app" }), ...server.decks];
  const left = await removeDeck("deck-1");
  assert.deepEqual(server.decks.map((deck) => deck.id), ["from-the-app", "deck-2"]);
  assert.deepEqual(left, server.decks);
});

test("nothing is written back while the decks cannot be read", async () => {
  const server = deckServer([sampleDeck(), sampleDeck({ id: "deck-2" })]);
  const { removeDeck, saveDeck } = await import(`../app/decks/deck-storage.ts?unread=${Date.now()}`);
  server.isReadable = false;
  await assert.rejects(removeDeck("deck-1"));
  await assert.rejects(saveDeck(sampleDeck({ id: "deck-3" }), null));
  assert.equal(server.writes, 0);
  server.isReadable = true;
  await saveDeck(sampleDeck({ id: "deck-3" }), null);
  assert.deepEqual(server.decks.map((deck) => deck.id), ["deck-3", "deck-1", "deck-2"], "a failure does not hold up later changes");
});

test("a deck changed or deleted elsewhere is only overwritten on purpose", async () => {
  const opened = sampleDeck().updatedAt;
  const elsewhere = sampleDeck({ name: "别处修改", updatedAt: "2026-07-16T10:00:00.000Z" });
  const server = deckServer([elsewhere]);
  const { DeckChangedError, saveDeck } = await import(`../app/decks/deck-storage.ts?changed=${Date.now()}`);
  const mine = sampleDeck({ name: "本页修改", updatedAt: "2026-07-17T10:00:00.000Z" });
  await assert.rejects(saveDeck(mine, opened), DeckChangedError);
  assert.deepEqual(server.decks, [elsewhere]);
  await saveDeck(mine, opened, true);
  assert.deepEqual(server.decks, [mine]);
  await saveDeck({ ...mine, name: "再次修改" }, mine.updatedAt);
  assert.equal(server.decks[0].name, "再次修改");
  server.decks = [];
  await assert.rejects(saveDeck(mine, mine.updatedAt), DeckChangedError);
});

test("two changes at the same time do not undo each other", async () => {
  const server = deckServer([sampleDeck(), sampleDeck({ id: "deck-2" }), sampleDeck({ id: "deck-3" })]);
  const { removeDeck } = await import(`../app/decks/deck-storage.ts?queue=${Date.now()}`);
  await Promise.all([removeDeck("deck-1"), removeDeck("deck-2")]);
  assert.deepEqual(server.decks.map((deck) => deck.id), ["deck-3"]);
});

test("pinning a work keeps the works pinned elsewhere", async () => {
  let codes = ["EVA"];
  globalThis.window = { localStorage: memoryStorage({ "uptcg-db-pinned-series-migrated-v1": "1" }) };
  globalThis.fetch = async (_url, init = {}) => {
    if (init.method !== "PUT") return Response.json({ codes });
    codes = JSON.parse(init.body).codes;
    return Response.json({ ok: true });
  };
  const { setPinned } = await import("../app/components/pinned-series-storage.ts");
  codes = ["EVA", "MST"];
  await setPinned("KMY", true);
  assert.deepEqual(codes, ["EVA", "MST", "KMY"]);
  await setPinned("EVA", false);
  assert.deepEqual(codes, ["MST", "KMY"]);
});
