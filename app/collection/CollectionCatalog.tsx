"use client";

import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CardDetail } from "../components/CardDetail";
import { EnergyChoice } from "../components/energy";
import { FilterBar, FilterSelect, FilterToggle } from "../components/FilterBar";
import { Icon } from "../components/Icon";
import { SeriesHero, SeriesPicker } from "../components/SeriesHero";
import { useSelectedWork } from "../components/work-selection";
import { useWorkTheme } from "../components/WorkTheme";
import type { UaCard, UaWork } from "../cards/CardCatalog";
import { CardGrid } from "../cards/CardGrid";
import { cardColor, hasColor, searchText, unique } from "../cards/card-search";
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
        works={works}
        verb="收藏"
        onSelect={open}
        describe={(work) => {
          const owned = collectionByWork.get(work.code) ?? { copies: 0, kinds: 0 };
          return isReady ? `${owned.kinds} 种 · ${owned.copies} 张` : "- 种 · - 张";
        }}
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
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState("all");
  const [color, setColor] = useState("all");
  const [category, setCategory] = useState("all");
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

  const rarityOptions = useMemo(() => unique(cards.map((card) => card.rarity)), [cards]);
  const colorOptions = useMemo(() => unique(cards.map(cardColor)), [cards]);
  const categoryOptions = useMemo(() => unique(cards.map((card) => card.category)), [cards]);
  const needle = useDeferredValue(query).trim().toLocaleLowerCase("ja");
  const ownedEntries = ownedOnly ? entries : null;
  const isWanted = wantedOnly ? wantedCount : null;
  const filteredCards = useMemo(() => cards.filter((card) => (
    (!needle || searchText(card).includes(needle)) &&
    (rarity === "all" || card.rarity === rarity) &&
    (color === "all" || hasColor(card, color)) &&
    (category === "all" || card.category === category) &&
    (!ownedEntries || (ownedEntries[card.image]?.count || 0) > 0) &&
    (!isWanted || isWanted(card) > 0)
  )), [cards, category, color, isWanted, needle, ownedEntries, rarity]);
  const sortedCards = useMemo(() => orderByPrice(filteredCards, order, (card) => prices.find(card)?.sell), [filteredCards, order, prices]);

  const resetFilters = () => {
    setQuery("");
    setRarity("all");
    setColor("all");
    setCategory("all");
    setOwnedOnly(false);
    setWantedOnly(false);
  };

  // Cards keep one handler, so changing a count renders only that card.
  const setCardCount = useCallback<CountChange>((card, count) => setCount(card, count, work), [setCount, work]);
  const setCardWanted = useCallback<CountChange>((card, count) => setWanted(card, count, work), [setWanted, work]);
  const closeDetail = useCallback(() => setSelected(null), []);
  const isFiltered = Boolean(query) || rarity !== "all" || color !== "all" || category !== "all" || ownedOnly || wantedOnly;

  return (
    <>
      <SeriesHero work={work} onBack={onBack}>
        <span><strong>{isReady ? owned.kinds : "-"}</strong> 种</span>
        <span><strong>{isReady ? owned.copies : "-"}</strong> 张</span>
        <span>售价合计 <strong>{formatYen(isReady ? prices.total(ownedItems) : null)}</strong></span>
      </SeriesHero>

      <div className="toolbar">
        <FilterBar query={query} setQuery={setQuery} placeholder="卡名、编号或效果" isFiltered={isFiltered} onReset={resetFilters}>
          <EnergyChoice canClear available={colorOptions} value={color} onChange={(code) => setColor(code || "all")} />
          <FilterSelect label="稀有度" allLabel="全部稀有度" options={rarityOptions} value={rarity} onChange={setRarity} />
          <FilterSelect label="卡牌类型" allLabel="全部类型" options={categoryOptions} value={category} onChange={setCategory} />
          <FilterToggle checked={ownedOnly} onChange={setOwnedOnly}>已拥有</FilterToggle>
          <FilterToggle checked={wantedOnly} onChange={setWantedOnly}>想要</FilterToggle>
        </FilterBar>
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
              <CardGrid cards={sortedCards} listKey={[needle, rarity, color, category, ownedOnly, wantedOnly, order].join("|")}>
                {(card) => <CollectionCard card={card} count={entries[card.image]?.count || 0} key={card.image} onCount={setCardCount} onSelect={setSelected} onWanted={setCardWanted} price={prices.find(card)?.sell ?? null} wanted={wantedCount(card)} />}
              </CardGrid>
            ) : (
              <div className="placeholder"><h2>暂无符合条件的卡牌</h2></div>
            )}
          </>
        )}
      </section>

      {selected && <CardDetail card={selected} onClose={closeDetail} onWanted={(count) => setCardWanted(selected, count)} wanted={isReady ? wantedCount(selected) : null} workCode={work.code} />}
    </>
  );
}
