import type { UaCard } from "../cards/CardCatalog";

export const DECK_STORAGE_KEY = "uptcg-local-decks-v1";
const DECK_MIGRATION_KEY = "uptcg-db-decks-migrated-v1";
const DECK_RECOVERY_KEY = "uptcg-db-decks-recovered-v2";

export type SavedDeckCard = {
  card: UaCard;
  count: number;
};

export type SavedDeck = {
  cards: SavedDeckCard[];
  color?: string;
  id: string;
  name: string;
  seriesCode: string;
  seriesName: string;
  updatedAt: string;
};

function loadCachedDecks(): SavedDeck[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function cacheDecks(decks: SavedDeck[]) {
  window.localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify(decks));
}

export function mergeDecks(databaseDecks: SavedDeck[], localDecks: SavedDeck[]) {
  const merged = new Map<string, SavedDeck>();
  for (const deck of [...databaseDecks, ...localDecks]) {
    const current = merged.get(deck.id);
    if (!current || Date.parse(deck.updatedAt) >= Date.parse(current.updatedAt)) merged.set(deck.id, deck);
  }
  return [...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

async function fetchDecks() {
  const response = await fetch("/api/decks", { cache: "no-store" });
  if (!response.ok) throw new Error("database_read_failed");
  const value = await response.json() as { decks?: SavedDeck[] };
  // Taking an unknown answer for no decks would lead to writing it back that way.
  if (!Array.isArray(value.decks)) throw new Error("database_read_failed");
  return value.decks;
}

async function writeDecks(decks: SavedDeck[]) {
  const response = await fetch("/api/decks", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ decks }),
  });
  if (!response.ok) throw new Error("database_write_failed");
}

async function loadDecksOnce(): Promise<SavedDeck[]> {
  if (typeof window === "undefined") return [];
  const cached = loadCachedDecks();
  try {
    const databaseDecks = await fetchDecks();
    if (window.localStorage.getItem(DECK_RECOVERY_KEY) !== "1") {
      const merged = mergeDecks(databaseDecks, cached);
      if (cached.length && JSON.stringify(merged) !== JSON.stringify(databaseDecks)) {
        await writeDecks(merged);
      }
      cacheDecks(merged);
      window.localStorage.setItem(DECK_MIGRATION_KEY, "1");
      window.localStorage.setItem(DECK_RECOVERY_KEY, "1");
      return merged;
    }
    cacheDecks(databaseDecks);
    return databaseDecks;
  } catch {
    return cached;
  }
}

let deckLoadPromise: Promise<SavedDeck[]> | undefined;

export function loadDecks(): Promise<SavedDeck[]> {
  deckLoadPromise ??= loadDecksOnce().finally(() => { deckLoadPromise = undefined; });
  return deckLoadPromise;
}

export async function storeDecks(decks: SavedDeck[]) {
  await writeDecks(decks);
  cacheDecks(decks);
  window.localStorage.setItem(DECK_MIGRATION_KEY, "1");
}

/** The deck in the database is not the one the changes were made to. */
export class DeckChangedError extends Error {}

let lastChange: Promise<unknown> = Promise.resolve();

/**
 * All decks are written at once. They are read right before, as a page that has
 * been open for a while does not know the decks saved elsewhere since. Without
 * an answer nothing is written. Returns the decks as they are now.
 */
function changeDecks(change: (decks: SavedDeck[]) => SavedDeck[]): Promise<SavedDeck[]> {
  const result = lastChange.then(async () => {
    const decks = change(await fetchDecks());
    await storeDecks(decks);
    return decks;
  });
  lastChange = result.catch(() => undefined);
  return result;
}

export function removeDeck(id: string) {
  return changeDecks((decks) => decks.filter((deck) => deck.id !== id));
}

/**
 * Puts a deck first. `basedOn` is the moment of the version it was made from, or
 * null for a new deck; another version in the database is kept unless `overwrites`.
 */
export function saveDeck(deck: SavedDeck, basedOn: string | null, overwrites = false) {
  return changeDecks((decks) => {
    const current = decks.find((item) => item.id === deck.id);
    if (!overwrites && basedOn !== null && current?.updatedAt !== basedOn) throw new DeckChangedError();
    return [deck, ...decks.filter((item) => item.id !== deck.id)];
  });
}

export function deckCardCount(deck: SavedDeck) {
  return deck.cards.reduce((total, item) => total + item.count, 0);
}
