"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { loadCards, type CardFile } from "../cards/card-source";
import { useCollection } from "../collection/use-collection";
import { usePrices } from "../prices/use-prices";
import type { SavedDeck } from "./deck-storage";
import { groupPrintings, neededCards, ownedCopies } from "./shortage";

/** What it takes to find every printing of the cards of a work. */
export type CardSources = Array<{ code: string; datasets: CardFile[] }>;

/** Compares decks with the collection. Nothing is known until the collection has been read. */
export function useShortage(decks: SavedDeck[], sources: CardSources) {
  const { entries, isReady, notice, setCount, setWanted, wantedCount } = useCollection();
  const codes = [...new Set(decks.map((deck) => deck.seriesCode))].sort();
  const key = codes.join(",");
  const prices = usePrices(codes);
  const [catalogue, setCatalogue] = useState<{ cards: UaCard[]; key: string } | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const works = key.split(",");
    // Without the catalogue the printings in the decks still have their prices.
    loadCards(sources.filter((work) => works.includes(work.code)).flatMap((work) => work.datasets))
      .catch(() => [])
      .then((cards) => { if (!cancelled) setCatalogue({ cards, key }); });
    return () => { cancelled = true; };
  }, [key, sources]);

  const printings = useMemo(() => catalogue?.key === key ? groupPrintings(catalogue.cards) : null, [catalogue, key]);
  const owned = useMemo(() => ownedCopies(Object.values(entries)), [entries]);
  const compare = useCallback(
    (chosen: SavedDeck[]) => isReady ? neededCards(chosen, owned, printings ?? new Map(), prices.find) : null,
    [isReady, owned, printings, prices.find],
  );
  const cost = useCallback(
    (cards: ReturnType<typeof compare>) => cards && printings
      ? prices.total(cards.filter((item) => item.missing).map((item) => ({ card: item.card, count: item.missing })))
      : null,
    [printings, prices],
  );

  return { compare, cost, entries, notice, prices, setCount, setWanted, wantedCount };
}
