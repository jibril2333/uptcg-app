"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { CardDetail } from "../components/CardDetail";
import { FilterBar, FilterSelect, FilterToggle, GlassBar } from "../components/FilterBar";
import { SeriesHero, SeriesPicker } from "../components/SeriesHero";
import { useSelectedWork } from "../components/work-selection";
import { useWorkTheme } from "../components/WorkTheme";
import type { UaCard, UaWork } from "../cards/CardCatalog";
import { CardGrid, CardImage } from "../cards/CardGrid";
import { cardColor, searchText, unique } from "../cards/card-search";
import { loadCards } from "../cards/card-source";
import { loadCollection, storeCollectionEntry, type CollectionEntries, type CollectionEntry } from "./collection-storage";

type CountChange = (card: UaCard, count: number) => void;

const CollectionCard = memo(function CollectionCard({ card, count, onCount, onSelect }: {
  card: UaCard;
  count: number;
  onCount: CountChange;
  onSelect: (card: UaCard) => void;
}) {
  return (
    <article className={`card card--collectable${count ? " is-owned" : ""}`} data-scene-faded={count ? undefined : ""}>
      <div className="card__image">
        <button type="button" onClick={() => onSelect(card)} aria-label={`查看${card.name}卡牌详情`}><CardImage card={card} /></button>
        {card.rarity && <span className="card__badge">{card.rarity}</span>}
        <div className="stepper" role="group" aria-label={`${card.name}拥有数量`}>
          <button type="button" disabled={!count} onClick={() => onCount(card, count - 1)} aria-label={`减少一张${card.name}`}>−</button>
          <input type="number" min="0" max="99" inputMode="numeric" value={count} onChange={(event) => onCount(card, Number.parseInt(event.target.value || "0", 10))} aria-label={`${card.name}数量`} />
          <button type="button" onClick={() => onCount(card, count + 1)} aria-label={`增加一张${card.name}`}>＋</button>
        </div>
      </div>
      <strong>{card.name}</strong>
      <small>{card.cardNo}</small>
    </article>
  );
});

export function CollectionCatalog({ works }: { works: UaWork[] }) {
  const { close, open, work: activeWork } = useSelectedWork(works);
  const [entries, setEntries] = useState<CollectionEntries>({});
  useWorkTheme(activeWork?.code, undefined, activeWork?.image);
  const collectionItems = useMemo(() => Object.values(entries).filter((entry) => entry.count > 0), [entries]);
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

  useEffect(() => {
    let cancelled = false;
    void loadCollection().then((value) => { if (!cancelled) setEntries(value); });
    return () => { cancelled = true; };
  }, []);

  if (activeWork) {
    return (
      <WorkCollection
        key={activeWork.code}
        entries={entries}
        onBack={close}
        owned={collectionByWork.get(activeWork.code) ?? { copies: 0, kinds: 0 }}
        setEntries={setEntries}
        work={activeWork}
      />
    );
  }
  return (
    <>
      <header className="page-header">
        <h1>我的收集</h1>
        <p className="stat-line"><span><strong>{collectionItems.length}</strong> 种</span><span><strong>{totalCopies}</strong> 张</span></p>
      </header>
      <SeriesPicker
        works={works}
        verb="收藏"
        onSelect={open}
        describe={(work) => {
          const owned = collectionByWork.get(work.code) ?? { copies: 0, kinds: 0 };
          return `${owned.kinds} 种 · ${owned.copies} 张`;
        }}
      />
    </>
  );
}

function WorkCollection({ entries, onBack, owned, setEntries, work }: {
  entries: CollectionEntries;
  onBack: (cover: Element | null) => void;
  owned: { copies: number; kinds: number };
  setEntries: (entries: CollectionEntries) => void;
  work: UaWork;
}) {
  const { datasets } = work;
  const [cards, setCards] = useState<UaCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState("all");
  const [color, setColor] = useState("all");
  const [category, setCategory] = useState("all");
  const [ownedOnly, setOwnedOnly] = useState(false);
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
  const filteredCards = useMemo(() => cards.filter((card) => (
    (!needle || searchText(card).includes(needle)) &&
    (rarity === "all" || card.rarity === rarity) &&
    (color === "all" || cardColor(card) === color) &&
    (category === "all" || card.category === category) &&
    (!ownedEntries || (ownedEntries[card.image]?.count || 0) > 0)
  )), [cards, category, color, needle, ownedEntries, rarity]);

  const resetFilters = () => {
    setQuery("");
    setRarity("all");
    setColor("all");
    setCategory("all");
    setOwnedOnly(false);
  };

  const changeCount = (card: UaCard, count: number) => {
    const nextCount = Math.max(0, Math.min(99, Number.isFinite(count) ? count : 0));
    const next = { ...entries };
    let entry: CollectionEntry | null = null;
    if (!nextCount) {
      delete next[card.image];
    } else {
      entry = { card, count: nextCount, updatedAt: new Date().toISOString(), workCode: work.code, workName: work.name };
      next[card.image] = entry;
    }
    setEntries(next);
    setStorageNotice("正在保存…");
    void storeCollectionEntry(card.image, entry, next)
      .then(() => setStorageNotice("已保存到数据库"))
      .catch(() => setStorageNotice("保存失败，请重试"));
  };
  // Cards keep one handler, so changing a count renders only that card.
  const latestChange = useRef<CountChange>(changeCount);
  useEffect(() => { latestChange.current = changeCount; });
  const setCardCount = useCallback<CountChange>((card, count) => latestChange.current(card, count), []);

  const closeDetail = useCallback(() => setSelected(null), []);
  const isFiltered = Boolean(query) || rarity !== "all" || color !== "all" || category !== "all" || ownedOnly;

  return (
    <>
      <SeriesHero work={work} onBack={onBack}>
        <span><strong>{owned.kinds}</strong> 种</span>
        <span><strong>{owned.copies}</strong> 张</span>
      </SeriesHero>

      <GlassBar>
        <FilterBar query={query} setQuery={setQuery} placeholder="卡名、编号或效果" isFiltered={isFiltered} onReset={resetFilters}>
          <FilterSelect label="稀有度" allLabel="全部稀有度" options={rarityOptions} value={rarity} onChange={setRarity} />
          <FilterSelect label="颜色" allLabel="全部颜色" options={colorOptions} value={color} onChange={setColor} />
          <FilterSelect label="卡牌类型" allLabel="全部类型" options={categoryOptions} value={category} onChange={setCategory} />
          <FilterToggle checked={ownedOnly} onChange={setOwnedOnly}>已拥有</FilterToggle>
        </FilterBar>
      </GlassBar>

      <section className="card-area" aria-label={`${work.name}收藏目录`}>
        {isLoading ? (
          <div className="placeholder" role="status"><span className="spinner" /><p>正在读取卡牌资料</p></div>
        ) : loadError ? (
          <div className="placeholder"><h2>卡牌资料读取失败</h2><p>{loadError}</p></div>
        ) : (
          <>
            <p className="result-line">
              已拥有 <strong>{currentOwnedKinds}</strong> / {cards.length} 种 · {currentOwnedCopies} 张 · 显示 {filteredCards.length} 张
              {storageNotice && <span role="status">{storageNotice}</span>}
            </p>
            {filteredCards.length ? (
              <CardGrid cards={filteredCards} listKey={[needle, rarity, color, category, ownedOnly].join("|")}>
                {(card) => <CollectionCard card={card} count={entries[card.image]?.count || 0} key={card.image} onCount={setCardCount} onSelect={setSelected} />}
              </CardGrid>
            ) : (
              <div className="placeholder"><h2>暂无符合条件的卡牌</h2></div>
            )}
          </>
        )}
      </section>

      {selected && <CardDetail card={selected} onClose={closeDetail} />}
    </>
  );
}
