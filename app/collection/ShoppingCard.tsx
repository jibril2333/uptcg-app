"use client";

import type { ReactNode } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { CardImage, CardNumber } from "../cards/CardGrid";
import { Icon } from "../components/Icon";
import { formatStock, formatYen } from "../prices/shop-offers";
import type { Prices } from "../prices/use-prices";
import { CountStepper, type CountChange } from "./CollectionCard";

/** The best offer with the shop it belongs to. */
function findListing(prices: Prices, card: UaCard) {
  const offer = prices.find(card);
  const shop = offer && prices.shops.find((item) => item.find(card) === offer);
  return shop ? { offer, shop } : null;
}

/** One line of text for each card to buy. */
export function shoppingList(items: Array<{ card: UaCard; count: number }>, prices: Prices) {
  return items.map(({ card, count }) => {
    const listing = findListing(prices, card);
    return [count, card.cardNo, card.rarity, card.name, formatYen(listing?.offer.sell), listing?.shop.name].filter(Boolean).join(" ");
  }).join("\n");
}

/** A card to buy with its best offer. Once complete it is shown in grey. */
export function ShoppingCard({ card, children, label, onCount, onSelect, owned, prices, toBuy }: {
  card: UaCard;
  children?: ReactNode;
  label: string;
  onCount: CountChange;
  onSelect: () => void;
  owned: number;
  prices: Prices;
  toBuy: number;
}) {
  const listing = findListing(prices, card);
  return (
    <article className={`card card--missing${toBuy ? "" : " is-complete"}`}>
      <button className="card__image" type="button" onClick={onSelect} aria-label={`查看${card.name}卡牌详情`}>
        <CardImage card={card} />
        <span className="card__count">{label} {toBuy}</span>
      </button>
      {children}
      <CountStepper count={owned} onCount={(count) => onCount(card, count)} title={card.name} />
      <strong>{card.name}</strong>
      <CardNumber card={card} />
      <small className="card__price">{formatYen(listing?.offer.sell)}</small>
      {listing
        ? <a className="card__shop" href={`${listing.shop.origin}${listing.offer.path}`} target="_blank" rel="noreferrer">{listing.shop.name} {formatStock(listing.offer.stock)}<Icon name="external" /></a>
        : <span className="card__shop">-</span>}
    </article>
  );
}
