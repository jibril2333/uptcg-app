import type { SavedDeck, SavedDeckCard } from "./deck-storage";

const DRAFTS_KEY = "uptcg-deck-drafts-v1";
/** Stands in for the id of a deck that has not been saved yet. */
const NEW_DECK = "new";

/** Changes to a deck that have not been saved. This browser keeps them until they are saved or given up. */
export type DeckDraft = {
  /** Moment of the version the changes were made to; null for a new deck. */
  basedOn: string | null;
  cards: SavedDeckCard[];
  name: string;
  seriesCode: string;
};

function readDrafts(): Record<string, DeckDraft> {
  try {
    const value = JSON.parse(window.localStorage.getItem(DRAFTS_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

export function loadDraft(id: string): DeckDraft | null {
  const draft = readDrafts()[id || NEW_DECK];
  return draft && Array.isArray(draft.cards) && typeof draft.name === "string" ? draft : null;
}

/** Ids of the saved decks with changes. */
export function draftIds() {
  return Object.keys(readDrafts()).filter((id) => id !== NEW_DECK);
}

/** Keeps the changes to a deck, or forgets them with null. */
export function keepDraft(id: string, draft: DeckDraft | null) {
  const drafts = readDrafts();
  if (!draft && !drafts[id || NEW_DECK]) return;
  if (draft) drafts[id || NEW_DECK] = draft;
  else delete drafts[id || NEW_DECK];
  try {
    window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // Without room the deck can still be saved.
  }
}

/** Whether a deck holds other cards or has another name than a saved one. */
export function differs(draft: Pick<DeckDraft, "cards" | "name">, saved: Pick<SavedDeck, "cards" | "name">) {
  if (draft.name !== saved.name || draft.cards.length !== saved.cards.length) return true;
  const counts = new Map(saved.cards.map((item) => [item.card.image, item.count]));
  return draft.cards.some((item) => counts.get(item.card.image) !== item.count);
}
