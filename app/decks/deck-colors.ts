import type { UaCard } from "../cards/CardCatalog";
import { ANY_COLOR, cardColor } from "../cards/card-search.ts";

/** Colors of a deck with their cards, the main color first and cards of every color last. */
export function deckColors(items: Array<{ card: Pick<UaCard, "needEnergy">; count: number }>) {
  const counts = new Map<string, number>();
  for (const { card, count } of items) {
    const code = cardColor(card);
    if (code) counts.set(code, (counts.get(code) ?? 0) + count);
  }
  return [...counts]
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => Number(a.code === ANY_COLOR) - Number(b.code === ANY_COLOR) || b.count - a.count);
}
