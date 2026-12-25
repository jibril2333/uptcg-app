"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CardDetail } from "../components/CardDetail";
import { EnergyChoice } from "../components/energy";
import { FilterBar, FilterSelect, FilterToggle, ProductTabs } from "../components/FilterBar";
import { SeriesHero, SeriesPicker } from "../components/SeriesHero";
import { useSelectedWork } from "../components/work-selection";
import { useWorkTheme } from "../components/WorkTheme";
import { orderByPrice, type PriceOrder } from "../prices/price-order";
import { PriceSort } from "../prices/PriceSort";
import { PriceSource } from "../prices/PriceSource";
import { useCollection } from "../collection/use-collection";
import { usePrices } from "../prices/use-prices";
import { CardGrid, CardImage, CardNumber, CardPrice } from "./CardGrid";
import { cardColor, hasColor, searchText, unique } from "./card-search";
import { loadCards } from "./card-source";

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
  /** Name of the work as printed on the cards. */
  workTitle?: string;
};

export type UaWork = {
  code: string;
  datasets: UaDataset[];
  image: string;
  name: string;
  originalName: string;
};

const CatalogCard = memo(function CatalogCard({ card, onSelect, price }: { card: UaCard; onSelect: (card: UaCard) => void; price: number | null }) {
  return (
    <button className="card" type="button" onClick={() => onSelect(card)}>
      <span className="card__image"><CardImage card={card} /></span>
      <strong>{card.name}</strong>
      <CardNumber card={card} />
      <CardPrice value={price} />
    </button>
  );
});

export function CardCatalog({ works }: { works: UaWork[] }) {
  const { close, open, work: selectedWork } = useSelectedWork(works);
  const totalCards = works.reduce(
    (workTotal, work) => workTotal + work.datasets.reduce((total, dataset) => total + dataset.cardCount, 0),
    0,
  );
  useWorkTheme(selectedWork?.code);

  if (selectedWork) return <WorkCards key={selectedWork.code} work={selectedWork} onBack={close} />;
  return (
    <>
      <header className="page-header">
        <h1>系列卡表</h1>
        <p className="stat-line"><span><strong>{works.length}</strong> 个作品</span><span><strong>{totalCards.toLocaleString("zh-CN")}</strong> 张卡牌</span></p>
      </header>
      <SeriesPicker
        works={works}
        verb="卡表"
        onSelect={open}
        describe={(work) => `${work.datasets.length} 个产品 · ${work.datasets.reduce((total, dataset) => total + dataset.cardCount, 0)} 张`}
      />
    </>
  );
}

function WorkCards({ onBack, work }: { onBack: () => void; work: UaWork }) {
  const { datasets } = work;
  const { isReady, setWanted, wantedCount } = useCollection();
  const prices = usePrices([work.code]);
  const [activeProduct, setActiveProduct] = useState("");
  const [cards, setCards] = useState<UaCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState("all");
  const [color, setColor] = useState("all");
  const [category, setCategory] = useState("all");
  const [parallelOnly, setParallelOnly] = useState(false);
  const [order, setOrder] = useState<PriceOrder>("none");
  const [selected, setSelected] = useState<UaCard | null>(null);
  // A single product is all there is; it goes by its own name.
  const activeDataset = useMemo(
    () => datasets.length === 1 ? datasets[0] : datasets.find((dataset) => dataset.productKey === activeProduct),
    [activeProduct, datasets],
  );
  const officialListUrl = activeDataset?.officialListUrl ?? datasets[0]?.officialListUrl;
  const selectedCardTotal = datasets.reduce((total, dataset) => total + dataset.cardCount, 0);

  const resetCatalog = () => {
    setQuery("");
    setRarity("all");
    setColor("all");
    setCategory("all");
    setParallelOnly(false);
    setSelected(null);
  };

  const selectDataset = (productKey: string) => {
    setActiveProduct(productKey);
    setCards([]);
    resetCatalog();
  };

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    loadCards(activeDataset ? [activeDataset] : datasets)
      .then((loaded) => { if (!cancelled) setCards(loaded); })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            activeDataset
              ? "暂时无法读取这个产品的本地卡牌资料，请重新选择后再试。"
              : "暂时无法读取这个作品的全部卡牌资料，请重新选择后再试。",
          );
        }
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [activeDataset, datasets]);

  const rarityOptions = useMemo(() => unique(cards.map((card) => card.rarity)), [cards]);
  const categoryOptions = useMemo(() => unique(cards.map((card) => card.category)), [cards]);
  const colorOptions = useMemo(() => unique(cards.map(cardColor)), [cards]);

  // Typing stays responsive; the list follows when there is time.
  const needle = useDeferredValue(query).trim().toLocaleLowerCase("ja");
  const filteredCards = useMemo(() => cards.filter((card) => (
    (!needle || searchText(card).includes(needle)) &&
    (rarity === "all" || card.rarity === rarity) &&
    (color === "all" || hasColor(card, color)) &&
    (category === "all" || card.category === category) &&
    (!parallelOnly || card.rarity?.includes("★") || card.imageFileName.includes("_p"))
  )), [cards, category, color, needle, parallelOnly, rarity]);
  const sortedCards = useMemo(() => orderByPrice(filteredCards, order, (card) => prices.find(card)?.sell), [filteredCards, order, prices]);

  const closeDetail = useCallback(() => setSelected(null), []);
  const isFiltered = Boolean(query) || rarity !== "all" || color !== "all" || category !== "all" || parallelOnly;

  return (
    <>
      <SeriesHero work={work} onBack={onBack}>
        <span><strong>{datasets.length}</strong> 个产品</span>
        <span><strong>{selectedCardTotal}</strong> 张卡牌</span>
        {officialListUrl && <a href={officialListUrl} target="_blank" rel="noreferrer">官方卡表</a>}
      </SeriesHero>

      <div className="toolbar">
        <ProductTabs activeKey={activeDataset?.productKey} cardCount={selectedCardTotal} datasets={datasets} onSelect={selectDataset} />
        <FilterBar query={query} setQuery={setQuery} placeholder="卡名、编号或效果" isFiltered={isFiltered} onReset={resetCatalog}>
          <EnergyChoice canClear available={colorOptions} value={color} onChange={(code) => setColor(code || "all")} />
          <FilterSelect label="稀有度" allLabel="全部稀有度" options={rarityOptions} value={rarity} onChange={setRarity} />
          <FilterSelect label="卡牌类型" allLabel="全部类型" options={categoryOptions} value={category} onChange={setCategory} />
          <FilterToggle checked={parallelOnly} onChange={setParallelOnly}>平行卡</FilterToggle>
        </FilterBar>
      </div>

      <section className="card-area" aria-label={`${work.name}卡牌目录`}>
        {isLoading ? (
          <div className="placeholder" role="status"><span className="spinner" /><p>正在读取卡牌资料</p></div>
        ) : loadError ? (
          <div className="placeholder"><h2>卡牌资料读取失败</h2><p>{loadError}</p></div>
        ) : (
          <>
            <div className="result-bar">
              <p className="result-line">{activeDataset?.setCode ?? "全部"} · <strong>{filteredCards.length}</strong> / {cards.length} 张<PriceSource prices={prices} /></p>
              <PriceSort value={order} onChange={setOrder} />
            </div>
            {filteredCards.length ? (
              <CardGrid cards={sortedCards} listKey={[activeProduct, needle, rarity, color, category, parallelOnly, order].join("|")}>
                {(card) => <CatalogCard card={card} key={card.image} onSelect={setSelected} price={prices.find(card)?.sell ?? null} />}
              </CardGrid>
            ) : (
              <div className="placeholder"><h2>暂无符合条件的卡牌</h2></div>
            )}
          </>
        )}
      </section>

      {selected && <CardDetail card={selected} onClose={closeDetail} onWanted={(count) => setWanted(selected, count, work)} wanted={isReady ? wantedCount(selected) : null} workCode={work.code} />}
    </>
  );
}
