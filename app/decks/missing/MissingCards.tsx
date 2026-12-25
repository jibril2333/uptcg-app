"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import type { UaCard } from "../../cards/CardCatalog";
import { ShoppingCard, shoppingList } from "../../collection/ShoppingCard";
import { CardDetail } from "../../components/CardDetail";
import { copyText } from "../../components/copy-text";
import { FilterToggle } from "../../components/FilterBar";
import { Icon } from "../../components/Icon";
import { orderByPrice, type PriceOrder } from "../../prices/price-order";
import { PriceSort } from "../../prices/PriceSort";
import { PriceSource } from "../../prices/PriceSource";
import { formatYen } from "../../prices/shop-offers";
import type { NeededCard } from "../shortage";
import { useDecks } from "../use-decks";
import { useShortage, type CardSources } from "../use-shortage";

const countCopies = (cards: NeededCard[]) => cards.reduce((total, item) => total + item.missing, 0);

export function MissingCards({ sources }: { sources: CardSources }) {
  const { decks, isReady, requested } = useDecks();
  const { compare, cost, entries, notice, prices, setCount, setWanted, wantedCount } = useShortage(decks, sources);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [selected, setSelected] = useState<NeededCard | null>(null);
  // A card that is complete stays where it is until the page is opened again.
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set());
  const [copyState, setCopyState] = useState("");
  const [order, setOrder] = useState<PriceOrder>("none");

  const initial = decks.some((deck) => deck.id === requested) ? [requested] : decks.map((deck) => deck.id);
  const active = chosen ?? initial;
  const activeKey = active.join(",");
  const needed = useMemo(() => compare(decks.filter((deck) => activeKey.split(",").includes(deck.id))), [activeKey, compare, decks]);
  const sorted = useMemo(() => orderByPrice(needed ?? [], order, (item) => prices.find(item.card)?.sell), [needed, order, prices]);
  const missing = sorted.filter((item) => item.missing);
  const listed = sorted.filter((item) => item.missing || changed.has(item.number));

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
    copyText(shoppingList(missing.map(({ card, missing: count }) => ({ card, count })), prices)).then(() => setCopyState("已复制"), () => setCopyState("复制失败"));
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
          <div className="result-bar">
            <p className="result-line"><PriceSource prices={prices} /><span role="status">{copyState || notice}</span></p>
            <PriceSort value={order} onChange={setOrder} />
          </div>
          {listed.length ? (
            <div className="card-grid">
              {listed.map((item) => (
                <ShoppingCard
                  card={item.card}
                  key={item.number}
                  label="缺"
                  onCount={change(item)}
                  onSelect={() => setSelected(item)}
                  owned={entries[item.card.image]?.count ?? 0}
                  prices={prices}
                  toBuy={item.missing}
                />
              ))}
            </div>
          ) : (
            <div className="placeholder"><h2>暂无缺卡</h2></div>
          )}
        </>
      )}
      {selected && (
        <CardDetail
          card={selected.card}
          cards={listed.map((item) => item.card)}
          onClose={closeDetail}
          onOwned={(count) => change(selected)(selected.card, count)}
          onSelect={(card) => setSelected(listed.find((item) => item.card.image === card.image) ?? null)}
          onWanted={(count) => setWanted(selected.card, count, { code: selected.workCode, name: selected.workName })}
          owned={entries[selected.card.image]?.count ?? 0}
          wanted={wantedCount(selected.card)}
          workCode={selected.workCode}
        />
      )}
    </>
  );
}
