import type { UaCard } from "../cards/CardCatalog";
import { bestOffer, type ShopOffer } from "../prices/shop-offers.ts";
import { cardNumber } from "./deck-rules.ts";
import type { SavedDeck } from "./deck-storage";

/** A card of the decks and how many copies the collection lacks for all of them together. */
export type NeededCard = {
  /** The printing to buy: the best offer of all, else the one in the deck. */
  card: UaCard;
  missing: number;
  number: string;
  workCode: string;
  workName: string;
};

/** Copies by card number; any printing serves in a deck. */
export function ownedCopies(entries: Iterable<{ card: UaCard; count: number }>) {
  const owned = new Map<string, number>();
  for (const { card, count } of entries) owned.set(cardNumber(card), (owned.get(cardNumber(card)) ?? 0) + count);
  return owned;
}

export function groupPrintings(cards: UaCard[]) {
  const printings = new Map<string, UaCard[]>();
  for (const card of cards) printings.set(cardNumber(card), [...printings.get(cardNumber(card)) ?? [], card]);
  return printings;
}

/** The cards of one or more decks that are to be built at the same time. */
export function neededCards(
  decks: SavedDeck[],
  owned: ReadonlyMap<string, number>,
  printings: ReadonlyMap<string, UaCard[]>,
  findOffer: (card: UaCard) => ShopOffer | null,
): NeededCard[] {
  const needed = new Map<string, NeededCard>();
  for (const deck of decks) {
    for (const { card, count } of deck.cards) {
      const number = cardNumber(card);
      const known = needed.get(number);
      if (known) known.missing += count;
      else needed.set(number, { card, missing: count, number, workCode: deck.seriesCode, workName: deck.seriesName });
    }
  }
  return [...needed.values()].map((item) => {
    const offers = new Map((printings.get(item.number) ?? []).map((card) => [findOffer(card), card]));
    const best = bestOffer([...offers.keys()]);
    return {
      ...item,
      card: best && offers.get(best) || item.card,
      missing: Math.max(0, item.missing - (owned.get(item.number) ?? 0)),
    };
  }).sort((a, b) => a.workCode.localeCompare(b.workCode) || a.number.localeCompare(b.number));
}
