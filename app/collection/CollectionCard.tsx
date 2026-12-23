"use client";

import { memo } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { CardImage, CardNumber, CardPrice } from "../cards/CardGrid";
import { Icon } from "../components/Icon";

export type CountChange = (card: UaCard, count: number) => void;

export function CountStepper({ count, isDisabled, kind = "拥有", onCount, title }: { count: number; isDisabled?: boolean; kind?: string; onCount: (count: number) => void; title: string }) {
  return (
    <div className="stepper" role="group" aria-label={`${title}${kind}数量`}>
      <button type="button" disabled={isDisabled || !count} onClick={() => onCount(count - 1)} aria-label={`减少一张${title}`}>−</button>
      <input type="number" min="0" max="99" inputMode="numeric" disabled={isDisabled} value={count} onChange={(event) => onCount(Number.parseInt(event.target.value || "0", 10))} aria-label={`${title}数量`} />
      <button type="button" disabled={isDisabled} onClick={() => onCount(count + 1)} aria-label={`增加一张${title}`}>＋</button>
    </div>
  );
}

/** Marks a card as wanted, or no longer so. Lies on the card image beside it. */
export function WantButton({ card, count, onWanted }: { card: UaCard; count: number; onWanted: CountChange }) {
  return <button className="card__want" type="button" aria-pressed={count > 0} aria-label={`想要${card.name}`} title="想要" onClick={() => onWanted(card, count ? 0 : 1)}><Icon name="heart" /></button>;
}

/** A card with its owned count; without one it is shown in grey. */
export const CollectionCard = memo(function CollectionCard({ card, count, onCount, onSelect, onWanted, price, title = card.name, wanted = 0 }: {
  card: UaCard;
  count: number;
  onCount: CountChange;
  onSelect: (card: UaCard) => void;
  /** Left out where cards are not marked as wanted. */
  onWanted?: CountChange;
  /** Left out where prices are not shown. */
  price?: number | null;
  title?: string;
  wanted?: number;
}) {
  return (
    <article className={`card card--collectable${count ? " is-owned" : ""}`}>
      <button className="card__image" type="button" onClick={() => onSelect(card)} aria-label={`查看${title}卡牌详情`}><CardImage card={card} /></button>
      {onWanted && <WantButton card={card} count={wanted} onWanted={onWanted} />}
      <CountStepper count={count} onCount={(next) => onCount(card, next)} title={title} />
      <strong>{title}</strong>
      <CardNumber card={card} />
      {price !== undefined && <CardPrice value={price} />}
    </article>
  );
});
