"use client";

import { useEffect, useState } from "react";
import { loadDecks, type SavedDeck } from "./deck-storage";

/** The saved decks and the one named in the address, if any. */
export function useDecks() {
  const [state, setState] = useState<{ decks: SavedDeck[]; isReady: boolean; requested: string }>({ decks: [], isReady: false, requested: "" });

  useEffect(() => {
    let cancelled = false;
    const requested = new URLSearchParams(window.location.search).get("id") ?? "";
    void loadDecks().then((decks) => { if (!cancelled) setState({ decks, isReady: true, requested }); });
    return () => { cancelled = true; };
  }, []);

  return state;
}
