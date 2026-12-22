"use client";

import { memo } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { CardImage, CardNumber, CardPrice } from "../cards/CardGrid";

export type CountChange = (card: UaCard, count: number) => void;

export function OwnedStepper({ card, count, onCount, title }: { card: UaCard; count: number; onCount: CountChange; title: string }) {
  return (
    <div className="stepper" role="group" aria-label={`${title}拥有数量`}>
      <button type="button" disabled={!count} onClick={() => onCount(card, count - 1)} aria-label={`减少一张${title}`}>−</button>
      <input type="number" min="0" max="99" inputMode="numeric" value={count} onChange={(event) => onCount(card, Number.parseInt(event.target.value || "0", 10))} aria-label={`${title}数量`} />
      <button type="button" onClick={() => onCount(card, count + 1)} aria-label={`增加一张${title}`}>＋</button>
    </div>
  );
}

/** A card with its owned count; without one it is shown in grey. */
export const CollectionCard = memo(function CollectionCard({ card, count, onCount, onSelect, price, title = card.name }: {
  card: UaCard;
  count: number;
  onCount: CountChange;
  onSelect: (card: UaCard) => void;
  /** Left out where prices are not shown. */
  price?: number | null;
  title?: string;
}) {
  return (
    <article className={`card card--collectable${count ? " is-owned" : ""}`}>
      <button className="card__image" type="button" onClick={() => onSelect(card)} aria-label={`查看${title}卡牌详情`}><CardImage card={card} /></button>
      <OwnedStepper card={card} count={count} onCount={onCount} title={title} />
      <strong>{title}</strong>
      <CardNumber card={card} />
      {price !== undefined && <CardPrice value={price} />}
    </article>
  );
});
