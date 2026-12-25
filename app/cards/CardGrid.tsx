"use client";

import { startTransition, useCallback, useState, type ReactNode } from "react";
import { cardThumbnailUrl } from "../card-image";
import { Rarity } from "../components/energy";
import { formatYen } from "../prices/shop-offers";
import type { UaCard } from "./CardCatalog";

const BATCH = 48;

export function CardImage({ card }: { card: UaCard }) {
  return <img src={cardThumbnailUrl(card)} alt={`${card.cardNo} ${card.name}`} width="400" height="559" loading="lazy" decoding="async" />;
}

/** Best selling price; without a listing a dash keeps the place. */
export function CardPrice({ value }: { value: number | null }) {
  return <small className="card__price">{formatYen(value)}</small>;
}

/** Card number and rarity. The set code gives way first where space is short. */
export function CardNumber({ card }: { card: UaCard }) {
  const [set, number] = card.cardNo.includes("/") ? card.cardNo.split("/", 2) : ["", card.cardNo];
  return <small className="card__number"><span>{set && <i>{set}/</i>}{number}</span>{card.rarity && <Rarity value={card.rarity} />}</small>;
}

/**
 * Renders a long list in batches, well ahead of the scroll position. A new
 * `listKey` (another work or filter) starts again from the first batch. Where
 * `onEnd` is given, there are more cards to be added to the list.
 */
export function CardGrid({ cards, children, listKey, onEnd }: { cards: UaCard[]; children: (card: UaCard) => ReactNode; listKey: string; onEnd?: () => void }) {
  const [shown, setShown] = useState({ count: BATCH, listKey });
  const count = shown.listKey === listKey ? shown.count : BATCH;
  const isAtEnd = count >= cards.length;
  const more = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (isAtEnd) onEnd?.();
      else startTransition(() => setShown({ count: count + BATCH, listKey }));
    }, { rootMargin: "1800px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [count, isAtEnd, listKey, onEnd]);

  return (
    <>
      <div className="card-grid">{cards.slice(0, count).map(children)}</div>
      {(!isAtEnd || onEnd) && <div ref={more} key={`${count}/${cards.length}`} aria-hidden="true" />}
    </>
  );
}
