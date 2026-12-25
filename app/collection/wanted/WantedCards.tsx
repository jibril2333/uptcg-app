"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { CardDetail } from "../../components/CardDetail";
import { copyText } from "../../components/copy-text";
import { Icon } from "../../components/Icon";
import { orderByPrice, type PriceOrder } from "../../prices/price-order";
import { PriceSort } from "../../prices/PriceSort";
import { PriceSource } from "../../prices/PriceSource";
import { formatYen } from "../../prices/shop-offers";
import { usePrices } from "../../prices/use-prices";
import { WantButton } from "../CollectionCard";
import type { CollectionEntry } from "../collection-storage";
import { ShoppingCard, shoppingList } from "../ShoppingCard";
import { useCollection } from "../use-collection";
import { wantedCards } from "../wanted";

export function WantedCards() {
  const { entries, isReady, notice, setCount, setWanted, wantedCount, wantedEntries } = useCollection();
  const wanted = useMemo(() => wantedCards(wantedEntries, entries), [entries, wantedEntries]);
  // A card bought or no longer wanted stays where it is, in grey, until the page is opened again.
  const [kept, setKept] = useState<Record<string, CollectionEntry>>({});
  const [selected, setSelected] = useState<CollectionEntry | null>(null);
  const [copyState, setCopyState] = useState("");
  const [order, setOrder] = useState<PriceOrder>("none");
  const listed = useMemo(() => {
    const items = new Map([...Object.values(kept), ...wanted].map((entry) => [entry.card.image, entry]));
    return [...items.values()].sort((a, b) => a.workCode.localeCompare(b.workCode) || a.card.image.localeCompare(b.card.image));
  }, [kept, wanted]);
  const prices = usePrices(listed.map((entry) => entry.workCode));
  const inOrder = (items: CollectionEntry[]) => orderByPrice(items, order, (entry) => prices.find(entry.card)?.sell);
  const shown = inOrder(listed);

  const keep = (entry: CollectionEntry) => {
    setKept((current) => ({ ...current, [entry.card.image]: entry }));
    setCopyState("");
    return { code: entry.workCode, name: entry.workName };
  };
  const copyList = () => {
    copyText(shoppingList(inOrder(wanted), prices)).then(() => setCopyState("已复制"), () => setCopyState("复制失败"));
  };
  const closeDetail = useCallback(() => setSelected(null), []);

  return (
    <>
      <header className="page-header">
        <h1>想要的卡</h1>
        <p className="stat-line">
          <span><strong>{isReady ? wanted.reduce((total, entry) => total + entry.count, 0) : "-"}</strong> 张</span>
          <span><strong>{isReady ? wanted.length : "-"}</strong> 种</span>
          <span><strong>{formatYen(isReady ? prices.total(wanted) : null)}</strong></span>
        </p>
        <div className="page-header__actions">
          <Link className="button" href="/collection"><Icon name="back" />我的收集</Link>
          <button className="button" type="button" disabled={!wanted.length} onClick={copyList}>复制清单</button>
        </div>
      </header>

      {!isReady ? (
        <div className="placeholder" role="status"><span className="spinner" /></div>
      ) : listed.length ? (
        <>
          <div className="result-bar">
            <p className="result-line"><PriceSource prices={prices} /><span role="status">{copyState || notice}</span></p>
            <PriceSort value={order} onChange={setOrder} />
          </div>
          <div className="card-grid">
            {shown.map((entry) => {
              const { card } = entry;
              const toBuy = wantedCount(card);
              return (
                <ShoppingCard
                  card={card}
                  key={card.image}
                  label="想要"
                  onCount={(_, count) => setCount(card, count, keep(entry))}
                  onSelect={() => setSelected(entry)}
                  owned={entries[card.image]?.count ?? 0}
                  prices={prices}
                  toBuy={toBuy}
                >
                  <WantButton card={card} count={toBuy} onWanted={(_, count) => setWanted(card, count, keep(entry))} />
                </ShoppingCard>
              );
            })}
          </div>
        </>
      ) : (
        <div className="placeholder"><h2>暂无想要的卡</h2></div>
      )}
      {selected && (
        <CardDetail
          card={selected.card}
          cards={shown.map((entry) => entry.card)}
          onClose={closeDetail}
          onOwned={(count) => setCount(selected.card, count, keep(selected))}
          onSelect={(card) => setSelected(shown.find((entry) => entry.card.image === card.image) ?? null)}
          onWanted={(count) => setWanted(selected.card, count, keep(selected))}
          owned={entries[selected.card.image]?.count ?? 0}
          wanted={wantedCount(selected.card)}
          workCode={selected.workCode}
        />
      )}
    </>
  );
}
