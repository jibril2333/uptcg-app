"use client";

import { useEffect, useMemo, useState } from "react";
import { tokyoDate } from "../upcoming/official-products";
import { limitsOn, type RestrictedCard } from "./restrictions";
import { restrictedCards } from "./rules-data";

/** Copies allowed today, by card number. The list that ships with the app stands in until the current one arrives. */
export function useRestrictions() {
  const [cards, setCards] = useState(restrictedCards);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/restrictions")
      .then((response) => response.ok ? response.json() as Promise<{ cards: RestrictedCard[] }> : null)
      .then((value) => { if (!cancelled && value?.cards.length) setCards(value.cards); }, () => {});
    return () => { cancelled = true; };
  }, []);

  return useMemo(() => limitsOn(cards, tokyoDate()), [cards]);
}
