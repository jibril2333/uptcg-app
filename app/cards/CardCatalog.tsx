"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { CardDetail } from "../components/CardDetail";
import { CardFilterBar } from "../components/CardFilterBar";
import { ProductTabs } from "../components/FilterBar";
import { Icon } from "../components/Icon";
import { SeriesHero, SeriesPicker } from "../components/SeriesHero";
import { useSelectedWork } from "../components/work-selection";
import { useWorkTheme } from "../components/WorkTheme";
import { orderByPrice, type PriceOrder } from "../prices/price-order";
import { PriceSort } from "../prices/PriceSort";
import { PriceSource } from "../prices/PriceSource";
import { useCollection } from "../collection/use-collection";
import { usePrices, usePricesOnDemand } from "../prices/use-prices";
import { CardGrid, CardImage, CardNumber, CardPrice } from "./CardGrid";
import { filterOptions, isFiltering, matchesFilter, NO_FILTER } from "./card-filter";
import { loadCards } from "./card-source";
import { useCardSearch, type CardSearch } from "./use-card-search";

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

const CatalogCard = memo(function CatalogCard({ card, onSelect, onStay, price }: { card: UaCard; onSelect: (card: UaCard) => void; onStay?: (card: UaCard) => void; price: number | null }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!onStay || !button.current) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry.isIntersecting) timer = window.setTimeout(() => { observer.disconnect(); onStay(card); }, 500);
    });
    observer.observe(button.current);
    return () => { window.clearTimeout(timer); observer.disconnect(); };
  }, [card, onStay]);
  return (
    <button className="card" type="button" onClick={() => onSelect(card)} ref={button}>
      <span className="card__image"><CardImage card={card} /></span>
      <strong>{card.name}</strong>
      <CardNumber card={card} />
      <CardPrice value={price} />
    </button>
  );
});

export function CardCatalog({ works }: { works: UaWork[] }) {
  const { close, open, work: selectedWork } = useSelectedWork(works);
  const totalCards = works.reduce((total, work) => total + cardCount(work), 0);
  const [query, setQuery] = useState("");
  const { found, more } = useCardSearch(query);
  const foundWorks = useMemo(() => found && works.filter((work) => found.works.includes(work.code)), [found, works]);
  useWorkTheme(selectedWork?.code);

  if (selectedWork) return <WorkCards key={selectedWork.code} work={selectedWork} onBack={close} />;
  return (
    <>
      <header className="page-header page-header--stacked">
        <h1>系列卡表</h1>
        <p className="stat-line"><span><strong>{(foundWorks ?? works).length}</strong> 个作品</span><span><strong>{(found?.total ?? totalCards).toLocaleString("zh-CN")}</strong> 张卡牌</span></p>
        <div className="page-header__actions">
          <label className="search-field">
            <Icon name="search" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="作品、卡名、编号或效果" aria-label="搜索作品和卡牌" />
          </label>
        </div>
      </header>
      {!query.trim() ? (
        <SeriesPicker works={works} verb="卡表" onSelect={open} describe={describeWork} />
      ) : !found || !foundWorks ? (
        <div className="placeholder" role="status"><span className="spinner" /></div>
      ) : found.hasFailed ? (
        <div className="placeholder"><h2>搜索失败</h2></div>
      ) : !foundWorks.length && !found.total ? (
        <div className="placeholder"><h2>暂无搜索结果</h2></div>
      ) : (
        <SearchResults found={found} foundWorks={foundWorks} onMore={more} onOpen={open} works={works} />
      )}
    </>
  );
}

const cardCount = (work: UaWork) => work.datasets.reduce((total, dataset) => total + dataset.cardCount, 0);
const describeWork = (work: UaWork) => `${work.datasets.length} 个产品 · ${cardCount(work)} 张`;

/** Works and cards with the words that were searched for. */
function SearchResults({ found, foundWorks, onMore, onOpen, works }: {
  found: CardSearch;
  foundWorks: UaWork[];
  onMore: () => void;
  onOpen: (work: UaWork) => void;
  works: UaWork[];
}) {
  const { entries, isReady, setCount, setWanted, wantedCount } = useCollection();
  const { ask, prices } = usePricesOnDemand();
  const [selected, setSelected] = useState<UaCard | null>(null);
  const cards = useMemo(() => found.cards.map(({ card }) => card), [found]);
  const workOf = useMemo(() => {
    const byCode = new Map(works.map((work) => [work.code, work]));
    return new Map(found.cards.map(({ card, workCode }) => [card.image, byCode.get(workCode) ?? { code: workCode, name: workCode }]));
  }, [found, works]);
  const latestWorkOf = useRef(workOf);
  useEffect(() => { latestWorkOf.current = workOf; });
  // Cards keep one handler, so another price renders only its cards.
  const askForPrice = useCallback((card: UaCard) => {
    const work = latestWorkOf.current.get(card.image);
    if (work) ask(work.code);
  }, [ask]);
  const closeDetail = useCallback(() => setSelected(null), []);
  /** The search goes on where the cards found so far come to an end. */
  const select = useCallback((card: UaCard) => {
    setSelected(card);
    if (cards.length < found.total && cards.indexOf(card) >= cards.length - 6) onMore();
  }, [cards, found, onMore]);
  const work = selected && workOf.get(selected.image);

  return (
    <>
      {foundWorks.length > 0 && (
        <section className="series-section" aria-labelledby="found-works-title">
          <header><h2 id="found-works-title">作品</h2><span>{foundWorks.length} 个</span></header>
          <SeriesPicker works={foundWorks} verb="卡表" onSelect={onOpen} describe={describeWork} />
        </section>
      )}
      {found.total > 0 && (
        <section className="series-section" aria-labelledby="found-cards-title">
          <header><h2 id="found-cards-title">卡牌</h2><span>{found.total.toLocaleString("zh-CN")} 张</span></header>
          <p className="result-line"><PriceSource prices={prices} /></p>
          <CardGrid cards={cards} listKey={found.query} onEnd={cards.length < found.total ? onMore : undefined}>
            {(card) => <CatalogCard card={card} key={card.image} onSelect={setSelected} onStay={askForPrice} price={prices.find(card)?.sell ?? null} />}
          </CardGrid>
        </section>
      )}
      {selected && work && (
        <CardDetail
          card={selected}
          cards={cards}
          onClose={closeDetail}
          onOwned={(count) => setCount(selected, count, work)}
          onSelect={select}
          onWanted={(count) => setWanted(selected, count, work)}
          owned={isReady ? entries[selected.image]?.count ?? 0 : null}
          wanted={isReady ? wantedCount(selected) : null}
          workCode={work.code}
        />
      )}
    </>
  );
}

function WorkCards({ onBack, work }: { onBack: () => void; work: UaWork }) {
  const { datasets } = work;
  const { entries, isReady, setCount, setWanted, wantedCount } = useCollection();
  const prices = usePrices([work.code]);
  const [activeProduct, setActiveProduct] = useState("");
  const [cards, setCards] = useState<UaCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState(NO_FILTER);
  const [order, setOrder] = useState<PriceOrder>("none");
  const [selected, setSelected] = useState<UaCard | null>(null);
  // A single product is all there is; it goes by its own name.
  const activeDataset = useMemo(
    () => datasets.length === 1 ? datasets[0] : datasets.find((dataset) => dataset.productKey === activeProduct),
    [activeProduct, datasets],
  );
  const officialListUrl = activeDataset?.officialListUrl ?? datasets[0]?.officialListUrl;
  const selectedCardTotal = cardCount(work);

  /** The words searched for stay while products change. */
  const selectDataset = (productKey: string) => {
    setActiveProduct(productKey);
    setCards([]);
    setFilter(({ query }) => ({ ...NO_FILTER, query }));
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

  const options = useMemo(() => filterOptions(cards), [cards]);
  // Typing stays responsive; the list follows when there is time.
  const applied = useDeferredValue(filter);
  const filteredCards = useMemo(() => cards.filter((card) => matchesFilter(card, applied)), [applied, cards]);
  const sortedCards = useMemo(() => orderByPrice(filteredCards, order, (card) => prices.find(card)?.sell), [filteredCards, order, prices]);

  const closeDetail = useCallback(() => setSelected(null), []);

  return (
    <>
      <SeriesHero work={work} onBack={onBack}>
        <span><strong>{datasets.length}</strong> 个产品</span>
        <span><strong>{selectedCardTotal}</strong> 张卡牌</span>
        {officialListUrl && <a href={officialListUrl} target="_blank" rel="noreferrer">官方卡表</a>}
      </SeriesHero>

      <div className="toolbar">
        <ProductTabs activeKey={activeDataset?.productKey} cardCount={selectedCardTotal} datasets={datasets} onSelect={selectDataset} />
        <CardFilterBar filter={filter} isFiltered={isFiltering(filter)} onChange={(change) => setFilter((current) => ({ ...current, ...change }))} onReset={() => setFilter(NO_FILTER)} options={options} />
      </div>

      <section className="card-area" aria-label={`${work.name}卡牌目录`}>
        {isLoading ? (
          <div className="placeholder" role="status"><span className="spinner" /><p>正在读取卡牌资料</p></div>
        ) : loadError ? (
          <div className="placeholder"><h2>卡牌资料读取失败</h2><p>{loadError}</p></div>
        ) : (
          <>
            <div className="result-bar">
              <p className="result-line">{activeDataset?.setCode ?? "全部"} · <strong>{filteredCards.length}</strong> / {cards.length} 张<PriceSource prices={prices} />{activeDataset && <span className="result-line__product">{activeDataset.productName}</span>}</p>
              <PriceSort value={order} onChange={setOrder} />
            </div>
            {filteredCards.length ? (
              <CardGrid cards={sortedCards} listKey={[activeProduct, ...Object.values(applied), order].join("|")}>
                {(card) => <CatalogCard card={card} key={card.image} onSelect={setSelected} price={prices.find(card)?.sell ?? null} />}
              </CardGrid>
            ) : (
              <div className="placeholder"><h2>暂无符合条件的卡牌</h2></div>
            )}
          </>
        )}
      </section>

      {selected && <CardDetail card={selected} cards={sortedCards} onClose={closeDetail} onOwned={(count) => setCount(selected, count, work)} onSelect={setSelected} onWanted={(count) => setWanted(selected, count, work)} owned={isReady ? entries[selected.image]?.count ?? 0 : null} wanted={isReady ? wantedCount(selected) : null} workCode={work.code} />}
    </>
  );
}
