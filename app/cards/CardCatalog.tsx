"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CardDetail } from "../components/CardDetail";
import { FilterBar, FilterSelect, FilterToggle } from "../components/FilterBar";
import { GlassSurface } from "../components/GlassSurface";
import { SeriesHero, SeriesPicker } from "../components/SeriesHero";
import { useWorkTheme } from "../components/WorkTheme";
import { cardImageUrl } from "../card-image";

export type UaCard = {
  ap?: string;
  attributes?: string;
  bp?: string;
  cardNo: string;
  category?: string;
  detailOfficialUrl: string;
  effect?: string;
  generatedEnergy?: string[];
  image: string;
  imageFileName: string;
  imageOfficialUrl?: string;
  name: string;
  needEnergy?: string;
  product?: string;
  rarity?: string;
  ruby?: string;
  title?: string;
  trigger?: string;
};

export type UaDataset = {
  cardCount: number;
  colors: string[];
  coverImage?: string;
  dataUrl: string;
  officialListUrl: string;
  productKey: string;
  productName: string;
  seriesId: string;
  setCode: string;
  syncedAt: string;
  workCode: string;
};

export type UaWork = {
  code: string;
  datasets: UaDataset[];
  image: string;
  name: string;
  originalName: string;
};

function unique(values: Array<string | undefined>) {
  return [...new Set(values.filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "ja"));
}

function cardColor(card: UaCard) {
  return card.needEnergy?.match(/^[赤青黄緑紫]/)?.[0] ?? "";
}

export function CardCatalog({ works }: { works: UaWork[] }) {
  const [activeWork, setActiveWork] = useState("");
  const [activeProduct, setActiveProduct] = useState("");
  const [cards, setCards] = useState<UaCard[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState("all");
  const [color, setColor] = useState("all");
  const [category, setCategory] = useState("all");
  const [parallelOnly, setParallelOnly] = useState(false);
  const [selected, setSelected] = useState<UaCard | null>(null);
  const cardCache = useRef(new Map<string, UaCard[]>());
  const selectedWork = useMemo(() => works.find((work) => work.code === activeWork), [activeWork, works]);
  useWorkTheme(selectedWork?.code, undefined, selectedWork?.image);
  const datasets = useMemo(() => selectedWork?.datasets ?? [], [selectedWork]);
  const activeDataset = useMemo(
    () => datasets.find((dataset) => dataset.productKey === activeProduct),
    [activeProduct, datasets],
  );
  const officialListUrl = activeDataset?.officialListUrl ?? datasets[0]?.officialListUrl;
  const totalCards = works.reduce(
    (workTotal, work) => workTotal + work.datasets.reduce((total, dataset) => total + dataset.cardCount, 0),
    0,
  );
  const selectedCardTotal = datasets.reduce((total, dataset) => total + dataset.cardCount, 0);

  const resetCatalog = () => {
    setQuery("");
    setRarity("all");
    setColor("all");
    setCategory("all");
    setParallelOnly(false);
    setSelected(null);
  };

  const selectWork = (work: UaWork) => {
    setActiveWork(work.code);
    setActiveProduct(work.datasets[0]?.productKey ?? "");
    setCards([]);
    const url = new URL(window.location.href);
    url.searchParams.set("series", work.code);
    window.history.replaceState({}, "", url);
    resetCatalog();
  };

  const selectDataset = (productKey: string) => {
    setActiveProduct(activeProduct === productKey ? "" : productKey);
    setCards([]);
    resetCatalog();
  };

  const returnToWorks = () => {
    setActiveWork("");
    setActiveProduct("");
    setCards([]);
    const url = new URL(window.location.href);
    url.searchParams.delete("series");
    window.history.replaceState({}, "", url);
    resetCatalog();
  };

  useEffect(() => {
    const requestedCode = new URLSearchParams(window.location.search).get("series")?.toUpperCase();
    const requestedWork = works.find((work) => work.code === requestedCode);
    if (!requestedWork) return;
    setActiveWork(requestedWork.code);
    setActiveProduct(requestedWork.datasets[0]?.productKey ?? "");
  }, [works]);

  useEffect(() => {
    if (!selectedWork || !datasets.length) {
      setCards([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    const requestedDatasets = activeDataset ? [activeDataset] : datasets;
    setIsLoading(true);
    setLoadError("");

    Promise.all(requestedDatasets.map(async (dataset) => {
      const cached = cardCache.current.get(dataset.productKey);
      if (cached) return cached;

      const response = await fetch(dataset.dataUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as { cards?: UaCard[] };
      if (!data.cards?.length) throw new Error("卡牌数据为空");
      cardCache.current.set(dataset.productKey, data.cards);
      return data.cards;
    }))
      .then((cardGroups) => {
        const uniqueCards = new Map<string, UaCard>();
        cardGroups.flat().forEach((card) => uniqueCards.set(card.image, card));
        if (!cancelled) setCards([...uniqueCards.values()]);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            activeDataset
              ? "暂时无法读取这个产品的本地卡牌资料，请重新选择后再试。"
              : "暂时无法读取这个作品的全部卡牌资料，请重新选择后再试。",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeDataset, datasets, selectedWork]);

  const rarityOptions = useMemo(() => unique(cards.map((card) => card.rarity)), [cards]);
  const categoryOptions = useMemo(() => unique(cards.map((card) => card.category)), [cards]);
  const colorOptions = useMemo(() => unique(cards.map(cardColor)), [cards]);

  const filteredCards = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("ja");
    return cards.filter((card) => {
      const searchable = [card.name, card.ruby, card.cardNo, card.effect, card.trigger]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("ja");
      return (
        (!needle || searchable.includes(needle)) &&
        (rarity === "all" || card.rarity === rarity) &&
        (color === "all" || cardColor(card) === color) &&
        (category === "all" || card.category === category) &&
        (!parallelOnly || card.rarity?.includes("★") || card.imageFileName.includes("_p"))
      );
    });
  }, [cards, category, color, parallelOnly, query, rarity]);

  const closeDetail = useCallback(() => setSelected(null), []);
  const isFiltered = Boolean(query) || rarity !== "all" || color !== "all" || category !== "all" || parallelOnly;

  if (!selectedWork) {
    return (
      <>
        <header className="page-header">
          <h1>系列卡表</h1>
          <p className="stat-line"><span><strong>{works.length}</strong> 个作品</span><span><strong>{totalCards.toLocaleString("zh-CN")}</strong> 张卡牌</span></p>
        </header>
        <SeriesPicker
          works={works}
          verb="卡表"
          onSelect={selectWork}
          describe={(work) => `${work.datasets.length} 个产品 · ${work.datasets.reduce((total, dataset) => total + dataset.cardCount, 0)} 张`}
        />
      </>
    );
  }

  return (
    <>
      <SeriesHero work={selectedWork} onBack={returnToWorks}>
        <span><strong>{datasets.length}</strong> 个产品</span>
        <span><strong>{selectedCardTotal}</strong> 张卡牌</span>
        {officialListUrl && <a href={officialListUrl} target="_blank" rel="noreferrer">官方卡表</a>}
      </SeriesHero>

      <div className="glass-bar">
        <GlassSurface><div className="segmented">
          <div role="tablist" aria-label="卡牌产品">
            {datasets.map((dataset) => {
              const isActive = dataset.productKey === activeDataset?.productKey;
              return (
                <button
                  className={isActive ? "is-active" : undefined}
                  key={dataset.productKey}
                  title={isActive ? `${dataset.productName}（再次点击显示全系列）` : dataset.productName}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectDataset(dataset.productKey)}
                >
                  {dataset.setCode}<small>{dataset.cardCount}</small>
                </button>
              );
            })}
          </div>
        </div></GlassSurface>
        <FilterBar query={query} setQuery={setQuery} placeholder="卡名、编号或效果" isFiltered={isFiltered} onReset={resetCatalog}>
          <FilterSelect label="稀有度" allLabel="全部稀有度" options={rarityOptions} value={rarity} onChange={setRarity} />
          <FilterSelect label="颜色" allLabel="全部颜色" options={colorOptions} value={color} onChange={setColor} />
          <FilterSelect label="卡牌类型" allLabel="全部类型" options={categoryOptions} value={category} onChange={setCategory} />
          <FilterToggle checked={parallelOnly} onChange={setParallelOnly}>平行卡</FilterToggle>
        </FilterBar>
      </div>

      <section className="card-area" aria-label={`${selectedWork.name}卡牌目录`}>
        {isLoading ? (
          <div className="placeholder" role="status"><span className="spinner" /><p>正在读取卡牌资料</p></div>
        ) : loadError ? (
          <div className="placeholder"><h2>卡牌资料读取失败</h2><p>{loadError}</p></div>
        ) : (
          <>
            <p className="result-line">{activeDataset?.setCode ?? "全系列"} · <strong>{filteredCards.length}</strong> / {cards.length} 张</p>
            {filteredCards.length ? (
              <div className="card-grid">
                {filteredCards.map((card) => (
                  <button className="card" key={card.image} type="button" onClick={() => setSelected(card)}>
                    <span className="card__image">
                      <img src={cardImageUrl(card)} alt={`${card.cardNo} ${card.name}`} loading="lazy" />
                      {card.rarity && <span className="card__badge">{card.rarity}</span>}
                    </span>
                    <strong>{card.name}</strong>
                    <small>{card.cardNo}</small>
                  </button>
                ))}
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
