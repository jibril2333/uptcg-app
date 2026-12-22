"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import type { UaCard } from "../../cards/CardCatalog";
import { CardImage, CardNumber } from "../../cards/CardGrid";
import { OwnedStepper } from "../../collection/CollectionCard";
import { CardDetail } from "../../components/CardDetail";
import { copyText } from "../../components/copy-text";
import { FilterToggle } from "../../components/FilterBar";
import { Icon } from "../../components/Icon";
import { PriceSource } from "../../prices/PriceSource";
import { formatStock, formatYen } from "../../prices/shop-offers";
import type { Prices } from "../../prices/use-prices";
import type { NeededCard } from "../shortage";
import { useDecks } from "../use-decks";
import { useShortage, type CardSources } from "../use-shortage";

const countCopies = (cards: NeededCard[]) => cards.reduce((total, item) => total + item.missing, 0);

/** The best offer with the shop it belongs to. */
function findListing(prices: Prices, card: UaCard) {
  const offer = prices.find(card);
  const shop = offer && prices.shops.find((item) => item.find(card) === offer);
  return shop ? { offer, shop } : null;
}

export function MissingCards({ sources }: { sources: CardSources }) {
  const { decks, isReady, requested } = useDecks();
  const { compare, cost, entries, notice, prices, setCount } = useShortage(decks, sources);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [selected, setSelected] = useState<NeededCard | null>(null);
  // A card that is complete stays where it is until the page is opened again.
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set());
  const [copyState, setCopyState] = useState("");

  const initial = decks.some((deck) => deck.id === requested) ? [requested] : decks.map((deck) => deck.id);
  const active = chosen ?? initial;
  const activeKey = active.join(",");
  const needed = useMemo(() => compare(decks.filter((deck) => activeKey.split(",").includes(deck.id))), [activeKey, compare, decks]);
  const missing = needed?.filter((item) => item.missing) ?? [];
  const listed = needed?.filter((item) => item.missing || changed.has(item.number)) ?? [];

  const toggle = (id: string) => {
    setChosen(active.includes(id) ? active.filter((item) => item !== id) : [...active, id]);
    setChanged(new Set());
    setCopyState("");
  };
  const change = (item: NeededCard) => (card: UaCard, count: number) => {
    setChanged((current) => new Set(current).add(item.number));
    setCount(card, count, { code: item.workCode, name: item.workName });
  };
  const copyList = () => {
    const lines = missing.map((item) => {
      const listing = findListing(prices, item.card);
      return [item.missing, item.card.cardNo, item.card.rarity, item.card.name, formatYen(listing?.offer.sell), listing?.shop.name].filter(Boolean).join(" ");
    });
    copyText(lines.join("\n")).then(() => setCopyState("已复制"), () => setCopyState("复制失败"));
  };
  const closeDetail = useCallback(() => setSelected(null), []);

  return (
    <>
      <header className="page-header">
        <h1>缺卡</h1>
        <p className="stat-line">
          <span><strong>{needed ? countCopies(missing) : "-"}</strong> 张</span>
          <span><strong>{needed ? missing.length : "-"}</strong> 种</span>
          <span><strong>{formatYen(cost(needed))}</strong></span>
        </p>
        <div className="page-header__actions">
          <Link className="button" href="/decks"><Icon name="back" />我的牌組</Link>
          <button className="button" type="button" disabled={!missing.length} onClick={copyList}>复制清单</button>
        </div>
      </header>

      {!isReady || !needed ? (
        <div className="placeholder" role="status"><span className="spinner" /></div>
      ) : !decks.length ? (
        <div className="placeholder"><h2>暂无牌组</h2></div>
      ) : (
        <>
          <div className="deck-choice" role="group" aria-label="牌组">
            {decks.map((deck) => (
              <FilterToggle checked={active.includes(deck.id)} key={deck.id} onChange={() => toggle(deck.id)}>
                <span>{deck.name}</span><b>{countCopies(compare([deck]) ?? [])}</b>
              </FilterToggle>
            ))}
          </div>
          <p className="result-line"><PriceSource prices={prices} /><span role="status">{copyState || notice}</span></p>
          {listed.length ? (
            <div className="card-grid">
              {listed.map((item) => {
                const { card } = item;
                const listing = findListing(prices, card);
                const count = entries[card.image]?.count || 0;
                return (
                  <article className={`card card--missing${item.missing ? "" : " is-complete"}`} key={item.number}>
                    <button className="card__image" type="button" onClick={() => setSelected(item)} aria-label={`查看${card.name}卡牌详情`}>
                      <CardImage card={card} />
                      <span className="card__count">缺 {item.missing}</span>
                    </button>
                    <OwnedStepper card={card} count={count} onCount={change(item)} title={card.name} />
                    <strong>{card.name}</strong>
                    <CardNumber card={card} />
                    <small className="card__price">{formatYen(listing?.offer.sell)}</small>
                    {listing
                      ? <a className="card__shop" href={`${listing.shop.origin}${listing.offer.path}`} target="_blank" rel="noreferrer">{listing.shop.name} {formatStock(listing.offer.stock)}<Icon name="external" /></a>
                      : <span className="card__shop">-</span>}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="placeholder"><h2>暂无缺卡</h2></div>
          )}
        </>
      )}
      {selected && <CardDetail card={selected.card} onClose={closeDetail} workCode={selected.workCode} />}
    </>
  );
}
