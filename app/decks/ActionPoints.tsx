"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { isActionPoint } from "../cards/card-search";
import { CollectionCard, type CountChange } from "../collection/CollectionCard";
import type { CollectionEntry } from "../collection/collection-storage";
import { useCollection } from "../collection/use-collection";
import { CardDetail } from "../components/CardDetail";
import { Icon } from "../components/Icon";
import { orderByPrice, type PriceOrder } from "../prices/price-order";
import { PriceSort } from "../prices/PriceSort";
import { PriceSource } from "../prices/PriceSource";
import { usePrices } from "../prices/use-prices";

/** The owned action point cards; the same records as in the collection. */
export function ActionPoints() {
  const { entries, isReady, notice, setCount, setWanted, wantedCount } = useCollection();
  const [selected, setSelected] = useState<CollectionEntry | null>(null);
  const [order, setOrder] = useState<PriceOrder>("none");
  // A card set to 0 stays where it is, in grey, until the page is opened again.
  const [removed, setRemoved] = useState<Record<string, CollectionEntry>>({});
  const owned = useMemo(() => Object.values(entries).filter((entry) => entry.count > 0 && isActionPoint(entry.card)), [entries]);
  const listed = useMemo(() => {
    const items = new Map([...Object.values(removed), ...owned].map((entry) => [entry.card.image, entry]));
    return [...items.values()].sort((a, b) => a.workCode.localeCompare(b.workCode) || a.card.imageFileName.localeCompare(b.card.imageFileName));
  }, [owned, removed]);
  const prices = usePrices(listed.map((entry) => entry.workCode));
  const shown = orderByPrice(listed, order, (entry) => prices.find(entry.card)?.sell);

  const change = (card: UaCard, count: number) => {
    const entry = listed.find((item) => item.card.image === card.image);
    if (!entry) return;
    setRemoved((current) => ({ ...current, [card.image]: entry }));
    setCount(card, count, { code: entry.workCode, name: entry.workName });
  };
  const closeDetail = useCallback(() => setSelected(null), []);

  return (
    <section className="action-points" aria-labelledby="action-points-title">
      <header>
        <h2 id="action-points-title">我的 AP</h2>
        <p className="stat-line">
          <span><strong>{isReady ? owned.length : "-"}</strong> 种</span>
          <span><strong>{isReady ? owned.reduce((total, entry) => total + entry.count, 0) : "-"}</strong> 张</span>
        </p>
        <Link className="button" href="/decks/ap"><Icon name="plus" />添加 AP</Link>
      </header>
      {!isReady ? (
        <div className="placeholder placeholder--small" role="status"><span className="spinner" /></div>
      ) : listed.length ? (
        <>
          <div className="result-bar">
            <p className="result-line"><PriceSource prices={prices} />{notice && <span role="status">{notice}</span>}</p>
            <PriceSort value={order} onChange={setOrder} />
          </div>
          <div className="card-grid">
            {shown.map((entry) => (
              <CollectionCard
                card={entry.card}
                count={entries[entry.card.image]?.count || 0}
                key={entry.card.image}
                onCount={change as CountChange}
                onSelect={() => setSelected(entry)}
                price={prices.find(entry.card)?.sell ?? null}
                title={entry.workName}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="placeholder placeholder--small"><p>暂无 AP 卡</p></div>
      )}
      {selected && (
        <CardDetail
          card={selected.card}
          cards={shown.map((entry) => entry.card)}
          onClose={closeDetail}
          onOwned={(count) => change(selected.card, count)}
          onSelect={(card) => setSelected(shown.find((entry) => entry.card.image === card.image) ?? null)}
          onWanted={(count) => setWanted(selected.card, count, { code: selected.workCode, name: selected.workName })}
          owned={entries[selected.card.image]?.count ?? 0}
          wanted={wantedCount(selected.card)}
          workCode={selected.workCode}
        />
      )}
    </section>
  );
}
