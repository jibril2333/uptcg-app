"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CardDetail } from "../components/CardDetail";
import { FilterBar, FilterSelect, FilterToggle } from "../components/FilterBar";
import { SeriesHero, SeriesPicker } from "../components/SeriesHero";
import { useWorkTheme } from "../components/WorkTheme";
import { cardImageUrl } from "../card-image";
import type { UaCard, UaWork } from "../cards/CardCatalog";
import { loadCollection, storeCollectionEntry, type CollectionEntries, type CollectionEntry } from "./collection-storage";

const EMPTY_DATASETS: UaWork["datasets"] = [];

function unique(values: Array<string | undefined>) {
  return [...new Set(values.filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "ja"));
}

function cardColor(card: UaCard) {
  return card.needEnergy?.match(/^[赤青黄緑紫]/)?.[0] ?? "";
}

export function CollectionCatalog({ works }: { works: UaWork[] }) {
  const [activeWorkCode, setActiveWorkCode] = useState("");
  const [cards, setCards] = useState<UaCard[]>([]);
  const [entries, setEntries] = useState<CollectionEntries>({});
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState("all");
  const [color, setColor] = useState("all");
  const [category, setCategory] = useState("all");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [selected, setSelected] = useState<UaCard | null>(null);
  const cardCache = useRef(new Map<string, UaCard[]>());

  const activeWork = works.find((work) => work.code === activeWorkCode);
  useWorkTheme(activeWork?.code, undefined, activeWork?.image);
  const datasets = activeWork?.datasets ?? EMPTY_DATASETS;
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
  const activeWorkOwned = collectionByWork.get(activeWorkCode) ?? { copies: 0, kinds: 0 };
  const currentOwnedKinds = useMemo(() => cards.filter((card) => (entries[card.image]?.count || 0) > 0).length, [cards, entries]);
  const currentOwnedCopies = useMemo(() => cards.reduce((total, card) => total + (entries[card.image]?.count || 0), 0), [cards, entries]);

  useEffect(() => {
    let cancelled = false;
    void loadCollection().then((value) => {
      if (!cancelled) setEntries(value);
    });
    const requestedCode = new URLSearchParams(window.location.search).get("series")?.toUpperCase();
    const requestedWork = works.find((work) => work.code === requestedCode);
    if (requestedWork) {
      setActiveWorkCode(requestedWork.code);
    }
    return () => { cancelled = true; };
  }, [works]);

  useEffect(() => {
    if (!datasets.length) {
      setCards([]);
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    Promise.all(datasets.map(async (dataset) => {
      const cached = cardCache.current.get(dataset.productKey);
      if (cached) return cached;
      const response = await fetch(dataset.dataUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as { cards?: UaCard[] };
      if (!data.cards?.length) throw new Error("empty");
      cardCache.current.set(dataset.productKey, data.cards);
      return data.cards;
    }))
      .then((cardGroups) => {
        if (cancelled) return;
        const combined = new Map<string, UaCard>();
        for (const card of cardGroups.flat()) combined.set(card.image, card);
        setCards([...combined.values()]);
      })
      .catch(() => {
        if (!cancelled) setLoadError("暂时无法读取这个系列的本地卡牌资料。");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, [datasets]);

  const rarityOptions = useMemo(() => unique(cards.map((card) => card.rarity)), [cards]);
  const colorOptions = useMemo(() => unique(cards.map(cardColor)), [cards]);
  const categoryOptions = useMemo(() => unique(cards.map((card) => card.category)), [cards]);
  const filteredCards = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("ja");
    return cards.filter((card) => {
      const searchable = [card.name, card.ruby, card.cardNo, card.effect].filter(Boolean).join(" ").toLocaleLowerCase("ja");
      return (
        (!needle || searchable.includes(needle)) &&
        (rarity === "all" || card.rarity === rarity) &&
        (color === "all" || cardColor(card) === color) &&
        (category === "all" || card.category === category) &&
        (!ownedOnly || (entries[card.image]?.count || 0) > 0)
      );
    });
  }, [cards, category, color, entries, ownedOnly, query, rarity]);

  const resetFilters = () => {
    setQuery("");
    setRarity("all");
    setColor("all");
    setCategory("all");
    setOwnedOnly(false);
  };

  const selectWork = (code: string) => {
    const work = works.find((item) => item.code === code);
    if (!work) return;
    setActiveWorkCode(work.code);
    setCards([]);
    setSelected(null);
    resetFilters();
    const url = new URL(window.location.href);
    url.searchParams.set("series", work.code);
    window.history.replaceState({}, "", url);
  };

  const returnToWorks = () => {
    setActiveWorkCode("");
    setCards([]);
    setSelected(null);
    resetFilters();
    const url = new URL(window.location.href);
    url.searchParams.delete("series");
    window.history.replaceState({}, "", url);
  };

  const setCardCount = (card: UaCard, count: number) => {
    const nextCount = Math.max(0, Math.min(99, Number.isFinite(count) ? count : 0));
    const next = { ...entries };
    let entry: CollectionEntry | null = null;
    if (!nextCount) {
      delete next[card.image];
    } else {
      entry = {
        card,
        count: nextCount,
        updatedAt: new Date().toISOString(),
        workCode: activeWork?.code ?? "",
        workName: activeWork?.name ?? "",
      };
      next[card.image] = entry;
    }
    setEntries(next);
    setStorageNotice("正在保存…");
    void storeCollectionEntry(card.image, entry, next)
      .then(() => setStorageNotice("已保存到数据库"))
      .catch(() => setStorageNotice("保存失败，请重试"));
  };

  const closeDetail = useCallback(() => setSelected(null), []);
  const isFiltered = Boolean(query) || rarity !== "all" || color !== "all" || category !== "all" || ownedOnly;

  if (!activeWork) {
    return (
      <>
        <header className="page-header">
          <h1>我的收集</h1>
          <p className="stat-line"><span><strong>{collectionItems.length}</strong> 种</span><span><strong>{totalCopies}</strong> 张</span></p>
        </header>
        <SeriesPicker
          works={works}
          verb="收藏"
          onSelect={(work) => selectWork(work.code)}
          describe={(work) => {
            const owned = collectionByWork.get(work.code) ?? { copies: 0, kinds: 0 };
            return `${owned.kinds} 种 · ${owned.copies} 张`;
          }}
        />
      </>
    );
  }

  return (
    <>
      <SeriesHero work={activeWork} onBack={returnToWorks}>
        <span><strong>{activeWorkOwned.kinds}</strong> 种</span>
        <span><strong>{activeWorkOwned.copies}</strong> 张</span>
      </SeriesHero>

      <div className="glass-bar">
        <FilterBar query={query} setQuery={setQuery} placeholder="卡名、编号或效果" isFiltered={isFiltered} onReset={resetFilters}>
          <FilterSelect label="稀有度" allLabel="全部稀有度" options={rarityOptions} value={rarity} onChange={setRarity} />
          <FilterSelect label="颜色" allLabel="全部颜色" options={colorOptions} value={color} onChange={setColor} />
          <FilterSelect label="卡牌类型" allLabel="全部类型" options={categoryOptions} value={category} onChange={setCategory} />
          <FilterToggle checked={ownedOnly} onChange={setOwnedOnly}>已拥有</FilterToggle>
        </FilterBar>
      </div>

      <section className="card-area" aria-label={`${activeWork.name}收藏目录`}>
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
              <div className="card-grid">
                {filteredCards.map((card) => {
                  const count = entries[card.image]?.count || 0;
                  return (
                    <article className={`card card--collectable${count ? " is-owned" : ""}`} key={card.image}>
                      <div className="card__image">
                        <button type="button" onClick={() => setSelected(card)} aria-label={`查看${card.name}卡牌详情`}>
                          <img src={cardImageUrl(card)} alt={`${card.cardNo} ${card.name}`} loading="lazy" />
                        </button>
                        {card.rarity && <span className="card__badge">{card.rarity}</span>}
                        <div className="stepper" role="group" aria-label={`${card.name}拥有数量`}>
                          <button type="button" disabled={!count} onClick={() => setCardCount(card, count - 1)} aria-label={`减少一张${card.name}`}>−</button>
                          <input type="number" min="0" max="99" inputMode="numeric" value={count} onChange={(event) => setCardCount(card, Number.parseInt(event.target.value || "0", 10))} aria-label={`${card.name}数量`} />
                          <button type="button" onClick={() => setCardCount(card, count + 1)} aria-label={`增加一张${card.name}`}>＋</button>
                        </div>
                      </div>
                      <strong>{card.name}</strong>
                      <small>{card.cardNo}</small>
                    </article>
                  );
                })}
              </div>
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
