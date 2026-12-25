import { triggerName } from "../decks/deck-rules.ts";
import type { UaCard } from "./CardCatalog";
import { cardColor, cardCost, hasColor, searchText, unique } from "./card-search.ts";

/** What a list of cards is narrowed to. An empty value leaves out nothing. */
export type CardFilter = {
  category: string;
  color: string;
  energy: string;
  parallelOnly: boolean;
  query: string;
  rarity: string;
  trigger: string;
};

export const NO_FILTER: CardFilter = { category: "", color: "", energy: "", parallelOnly: false, query: "", rarity: "", trigger: "" };

/** Energy a card needs; none for a card that is not paid for, such as an action point card. */
function cardEnergy(card: UaCard) {
  return cardColor(card) ? String(cardCost(card)) : undefined;
}

export function filterOptions(cards: UaCard[]) {
  return {
    category: unique(cards.map((card) => card.category)),
    color: unique(cards.map(cardColor)),
    energy: unique(cards.map(cardEnergy)).sort((a, b) => Number(a) - Number(b)),
    rarity: unique(cards.map((card) => card.rarity)),
    trigger: unique(cards.map(triggerName)),
  };
}

export function matchesFilter(card: UaCard, { category, color, energy, parallelOnly, query, rarity, trigger }: CardFilter) {
  const needle = query.trim().toLocaleLowerCase("ja");
  return (!needle || searchText(card).includes(needle))
    && (!category || card.category === category)
    && (!color || hasColor(card, color))
    && (!energy || cardEnergy(card) === energy)
    && (!rarity || card.rarity === rarity)
    && (!trigger || triggerName(card) === trigger)
    && (!parallelOnly || Boolean(card.rarity?.includes("★")) || card.imageFileName.includes("_p"));
}

export function isFiltering(filter: CardFilter) {
  return Object.values(filter).some(Boolean);
}
