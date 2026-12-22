"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadCollection } from "../collection/collection-storage";
import { loadDecks } from "../decks/deck-storage";

export function HomeWidgets({ cardCount }: { cardCount: number }) {
  const [deckCount, setDeckCount] = useState<number | null>(null);
  const [ownedCount, setOwnedCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadDecks().then((decks) => { if (!cancelled) setDeckCount(decks.length); });
    void loadCollection().then((entries) => {
      if (!cancelled) setOwnedCount(Object.values(entries).reduce((total, entry) => total + entry.count, 0));
    });
    return () => { cancelled = true; };
  }, []);

  const widgets = [
    { href: "/cards", label: "官方卡表", unit: "張", value: cardCount },
    { href: "/decks", label: "我的牌組", unit: "副", value: deckCount },
    { href: "/collection", label: "我的收集", unit: "張", value: ownedCount },
  ];

  return (
    <div className="home-counts">
      {widgets.map((widget) => (
        <Link href={widget.href} key={widget.href}>
          <span>{widget.label}</span>
          <strong>{widget.value === null ? "—" : widget.value.toLocaleString("zh-Hant")}<small>{widget.unit}</small></strong>
        </Link>
      ))}
    </div>
  );
}
