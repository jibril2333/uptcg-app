"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FoundCard } from "./search";

export type CardSearch = {
  cards: FoundCard[];
  hasFailed: boolean;
  /** The words these results belong to. */
  query: string;
  total: number;
  /** Codes of the works found. */
  works: string[];
};

async function search(query: string, offset: number, signal?: AbortSignal) {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}&offset=${offset}`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<Pick<CardSearch, "cards" | "total" | "works">>;
}

/** Looks through the cards of all works. The results stay until those for the next words are there. */
export function useCardSearch(text: string) {
  const query = text.trim();
  const [found, setFound] = useState<CardSearch | null>(null);
  const isAdding = useRef(false);

  useEffect(() => {
    if (!query) return;
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      search(query, 0, request.signal)
        .then((result) => setFound({ ...result, hasFailed: false, query }))
        .catch(() => { if (!request.signal.aborted) setFound({ cards: [], hasFailed: true, query, total: 0, works: [] }); });
    }, 150);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [query]);

  /** Adds the next cards to those shown. */
  const more = useCallback(() => {
    if (!found || isAdding.current || found.cards.length >= found.total) return;
    isAdding.current = true;
    search(found.query, found.cards.length)
      .then(({ cards }) => setFound((current) => current === found ? { ...found, cards: [...found.cards, ...cards] } : current))
      .catch(() => undefined)
      .finally(() => { isAdding.current = false; });
  }, [found]);

  return { found: query ? found : null, more };
}
