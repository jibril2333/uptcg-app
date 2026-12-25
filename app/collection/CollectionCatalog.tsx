"use client";

import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CardDetail } from "../components/CardDetail";
import { CardFilterBar } from "../components/CardFilterBar";
import { FilterToggle } from "../components/FilterBar";
import { Icon } from "../components/Icon";
import { SeriesHero, SeriesPicker } from "../components/SeriesHero";
import { useSelectedWork } from "../components/work-selection";
import { useWorkTheme } from "../components/WorkTheme";
import type { UaCard, UaWork } from "../cards/CardCatalog";
import { CardGrid } from "../cards/CardGrid";
import { filterOptions, isFiltering, matchesFilter, NO_FILTER } from "../cards/card-filter";
import { loadCards } from "../cards/card-source";
import { orderByPrice, type PriceOrder } from "../prices/price-order";
import { PriceSort } from "../prices/PriceSort";
import { PriceSource } from "../prices/PriceSource";
import { formatYen } from "../prices/shop-offers";
import { usePrices } from "../prices/use-prices";
import { CollectionCard, type CountChange } from "./CollectionCard";
import type { CollectionEntries } from "./collection-storage";
import { useCollection, type CollectionWork } from "./use-collection";
import { wantedCards } from "./wanted";

const cardCount = (work: UaWork) => work.datasets.reduce((total, dataset) => total + dataset.cardCount, 0);

export function CollectionCatalog({ works }: { works: UaWork[] }) {
  const { close, open, work: activeWork } = useSelectedWork(works);
  const { entries, isReady, notice, setCount, setWanted, wantedCount, wantedEntries } = useCollection();
  useWorkTheme(activeWork?.code);
  const collectionItems = useMemo(() => Object.values(entries).filter((entry) => entry.count > 0), [entries]);
  const prices = usePrices(collectionItems.map((entry) => entry.workCode));
  const totalCopies = useMemo(() => collectionItems.reduce((total, entry) => total + entry.count, 0), [collectionItems]);
  const collectionByWork = useMemo(() => {
    const summaries = new Map<string, { copies: number; kinds: number }>();
    for (const entry of collectionItems) {
      const summary = summaries.get(entry.workCode) ?? { copies: 0, kinds: 0 };
      summary.copies += entry.count;
      summary.kinds += 1;
      summaries.set(entry.workCode, summary);
    }
    return summaries;
  }, [collectionItems]);

  // Works with cards of one's own come first.
  const byProgress = useMemo(
    () => [...works].sort((a, b) => Number(collectionByWork.has(b.code)) - Number(collectionByWork.has(a.code))),
    [collectionByWork, works],
  );

  if (activeWork) {
    return (
      <WorkCollection
        key={activeWork.code}
        entries={entries}
        onBack={close}
        owned={collectionByWork.get(activeWork.code) ?? { copies: 0, kinds: 0 }}
        isReady={isReady}
        notice={notice}
        setCount={setCount}
        setWanted={setWanted}
        wantedCount={wantedCount}
        work={activeWork}
      />
    );
  }
  const toFind = wantedCards(wantedEntries, entries).reduce((total, entry) => total + entry.count, 0);
  return (
    <>
      <header className="page-header">
        <h1>我的收集</h1>
        <p className="stat-line"><span><strong>{isReady ? collectionItems.length : "-"}</strong> 种</span><span><strong>{isReady ? totalCopies : "-"}</strong> 张</span><span>售价合计 <strong>{formatYen(isReady ? prices.total(collectionItems) : null)}</strong></span></p>
        <div className="page-header__actions"><Link className="button" href="/collection/wanted"><Icon name="heart" />想要的卡 {isReady ? toFind : "-"} 张</Link></div>
      </header>
      <SeriesPicker
        works={byProgress}
        verb="收藏"
        onSelect={open}
        progress={(work) => (collectionByWork.get(work.code)?.kinds ?? 0) / Math.max(1, cardCount(work))}
        describe={(work) => {
          const owned = collectionByWork.get(work.code);
          return `${isReady ? owned?.kinds ?? 0 : "-"} / ${cardCount(work)} 种 · ${isReady ? owned?.copies ?? 0 : "-"} 张`;
        }}
        isPending={!isReady}
      />
    </>
  );
}

function WorkCollection({ entries, isReady, notice, onBack, owned, setCount, setWanted, wantedCount, work }: {
  entries: CollectionEntries;
  isReady: boolean;
  notice: string;
  onBack: () => void;
  owned: { copies: number; kinds: number };
  setCount: (card: UaCard, count: number, work: CollectionWork) => void;
  setWanted: (card: UaCard, count: number, work: CollectionWork) => void;
  wantedCount: (card: UaCard) => number;
  work: UaWork;
}) {
  const { datasets } = work;
  const prices = usePrices([work.code]);
  const ownedItems = useMemo(() => Object.values(entries).filter((entry) => entry.workCode === work.code), [entries, work.code]);
  const [cards, setCards] = useState<UaCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState(NO_FILTER);
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [wantedOnly, setWantedOnly] = useState(false);
  const [order, setOrder] = useState<PriceOrder>("none");
  const [selected, setSelected] = useState<UaCard | null>(null);
  const currentOwnedKinds = useMemo(() => cards.filter((card) => (entries[card.image]?.count || 0) > 0).length, [cards, entries]);
  const currentOwnedCopies = useMemo(() => cards.reduce((total, card) => total + (entries[card.image]?.count || 0), 0), [cards, entries]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    loadCards(datasets)
      .then((loaded) => { if (!cancelled) setCards(loaded); })
      .catch(() => { if (!cancelled) setLoadError("暂时无法读取这个系列的本地卡牌资料。"); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [datasets]);

  const options = useMemo(() => filterOptions(cards), [cards]);
  const applied = useDeferredValue(filter);
  const ownedEntries = ownedOnly ? entries : null;
  const isWanted = wantedOnly ? wantedCount : null;
  const filteredCards = useMemo(() => cards.filter((card) => (
    matchesFilter(card, applied) &&
    (!ownedEntries || (ownedEntries[card.image]?.count || 0) > 0) &&
    (!isWanted || isWanted(card) > 0)
  )), [applied, cards, isWanted, ownedEntries]);
  const sortedCards = useMemo(() => orderByPrice(filteredCards, order, (card) => prices.find(card)?.sell), [filteredCards, order, prices]);

  const resetFilters = () => {
    setFilter(NO_FILTER);
    setOwnedOnly(false);
    setWantedOnly(false);
  };

  // Cards keep one handler, so changing a count renders only that card.
  const setCardCount = useCallback<CountChange>((card, count) => setCount(card, count, work), [setCount, work]);
  const setCardWanted = useCallback<CountChange>((card, count) => setWanted(card, count, work), [setWanted, work]);
  const closeDetail = useCallback(() => setSelected(null), []);

  return (
    <>
      <SeriesHero work={work} onBack={onBack}>
        <span><strong>{isReady ? owned.kinds : "-"}</strong> 种</span>
        <span><strong>{isReady ? owned.copies : "-"}</strong> 张</span>
        <span>售价合计 <strong>{formatYen(isReady ? prices.total(ownedItems) : null)}</strong></span>
      </SeriesHero>

      <div className="toolbar">
        <CardFilterBar filter={filter} isFiltered={isFiltering(filter) || ownedOnly || wantedOnly} onChange={(change) => setFilter((current) => ({ ...current, ...change }))} onReset={resetFilters} options={options}>
          <FilterToggle checked={ownedOnly} onChange={setOwnedOnly}>已拥有</FilterToggle>
          <FilterToggle checked={wantedOnly} onChange={setWantedOnly}>想要</FilterToggle>
        </CardFilterBar>
      </div>

      <section className="card-area" aria-label={`${work.name}收藏目录`}>
        {isLoading || !isReady ? (
          <div className="placeholder" role="status"><span className="spinner" /><p>正在读取卡牌资料</p></div>
        ) : loadError ? (
          <div className="placeholder"><h2>卡牌资料读取失败</h2><p>{loadError}</p></div>
        ) : (
          <>
            <div className="result-bar">
              <p className="result-line">
                已拥有 <strong>{currentOwnedKinds}</strong> / {cards.length} 种 · {currentOwnedCopies} 张 · 显示 {filteredCards.length} 张
                <PriceSource prices={prices} />
                {notice && <span role="status">{notice}</span>}
              </p>
              <PriceSort value={order} onChange={setOrder} />
            </div>
            {filteredCards.length ? (
              <CardGrid cards={sortedCards} listKey={[...Object.values(applied), ownedOnly, wantedOnly, order].join("|")}>
                {(card) => <CollectionCard card={card} count={entries[card.image]?.count || 0} key={card.image} onCount={setCardCount} onSelect={setSelected} onWanted={setCardWanted} price={prices.find(card)?.sell ?? null} wanted={wantedCount(card)} />}
              </CardGrid>
            ) : (
              <div className="placeholder"><h2>暂无符合条件的卡牌</h2></div>
            )}
          </>
        )}
      </section>

      {selected && <CardDetail card={selected} cards={sortedCards} onClose={closeDetail} onOwned={(count) => setCardCount(selected, count)} onSelect={setSelected} onWanted={(count) => setCardWanted(selected, count)} owned={isReady ? entries[selected.image]?.count ?? 0 : null} wanted={isReady ? wantedCount(selected) : null} workCode={work.code} />}
    </>
  );
}
