"use client";

import { useRouter } from "next/navigation";
import { useCollection } from "../../collection/use-collection";
import { CardDetail } from "../../components/CardDetail";
import { CardFilterBar } from "../../components/CardFilterBar";
import { ENERGIES, EnergyChoice, EnergyToken, EnergyTokens, energyLabel } from "../../components/energy";
import { FilterToggle, ProductTabs } from "../../components/FilterBar";
import { Icon } from "../../components/Icon";
import { useWorkTheme } from "../../components/WorkTheme";
import { workPalette } from "../../components/work-theme";
import { smallCover } from "../../series-data";
import { SITE_NAME } from "../../site";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { UaCard, UaDataset, UaWork } from "../../cards/CardCatalog";
import { cardImageUrl, cardThumbnailUrl } from "../../card-image";
import { CardGrid, CardImage, CardNumber, CardPrice } from "../../cards/CardGrid";
import { filterOptions, isFiltering, matchesFilter, NO_FILTER, type CardFilter } from "../../cards/card-filter";
import { ANY_COLOR, cardCost, isActionPoint } from "../../cards/card-search";
import { loadCards } from "../../cards/card-source";
import { orderByPrice, type PriceOrder } from "../../prices/price-order";
import { PriceSort } from "../../prices/PriceSort";
import { PriceSource } from "../../prices/PriceSource";
import { formatYen } from "../../prices/shop-offers";
import { usePrices } from "../../prices/use-prices";
import { useRestrictions } from "../../rules/use-restrictions";
import { deckColors } from "../deck-colors";
import { cardNumber, DECK_SIZE, exceededLimits, limitReached, triggerLimits } from "../deck-rules";
import { differs, keepDraft, loadDraft, type DeckDraft } from "../deck-draft";
import { DeckChangedError, loadDecks, saveDeck, type SavedDeck, type SavedDeckCard } from "../deck-storage";

/** Pressing a card adds it to the deck; its details have a button of their own. */
const BuilderCard = memo(function BuilderCard({ card, limit, onAdd, onSelect, owned, price, quantity }: {
  card: UaCard;
  limit?: number;
  onAdd: (card: UaCard) => void;
  onSelect: (card: UaCard) => void;
  /** Copies in the collection; null until they are known. */
  owned: number | null;
  price: number | null;
  quantity: number;
}) {
  return (
    <article className="card-slot">
      <button className="card" type="button" onClick={() => onAdd(card)} aria-label={`加入 ${card.name}`}>
        <span className="card__image">
          <CardImage card={card} />
          {limit !== undefined && <span className="card__limit">限 {limit}</span>}
          {quantity > 0 && <span className="card__count">×{quantity}</span>}
          <span className="card__add"><Icon name="plus" /></span>
        </span>
        <strong>{card.name}</strong>
        <CardNumber card={card} />
        <span className="card__line"><CardPrice value={price} /><small data-none={!owned || undefined}>拥有 {owned ?? "-"}</small></span>
      </button>
      <span className="card-slot__image"><button className="card__info" type="button" onClick={() => onSelect(card)} aria-label={`查看${card.name}卡牌详情`} title="卡牌详情"><Icon name="info" /></button></span>
    </article>
  );
});

/** Products with cards of a color; all of them without one. */
function datasetsOf(datasets: UaDataset[], color: string) {
  return datasets.filter(({ colors }) => !color || !colors.length || colors.includes(color) || colors.includes(ANY_COLOR));
}

const DEFAULT_NAME = "我的牌組";

/** Action point cards are kept beside a deck. */
function withoutActionPoints<Deck extends { cards: SavedDeckCard[] }>(deck: Deck): Deck {
  return { ...deck, cards: deck.cards.filter((item) => !isActionPoint(item.card)) };
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

export function DeckBuilder({ works }: { works: UaWork[] }) {
  const [hasStarted, setHasStarted] = useState(false);
  const [activeWorkCode, setActiveWorkCode] = useState("");
  const [activeProduct, setActiveProduct] = useState("");
  const [cards, setCards] = useState<UaCard[]>([]);
  /** Cards of each product that can go into a deck. */
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [choices, setChoices] = useState(NO_FILTER);
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [order, setOrder] = useState<PriceOrder>("none");
  const [deckName, setDeckName] = useState(DEFAULT_NAME);
  const [deckId, setDeckId] = useState("");
  const [deckEntries, setDeckEntries] = useState<Record<string, SavedDeckCard>>({});
  const [notice, setNotice] = useState("");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [selected, setSelected] = useState<UaCard | null>(null);
  /** Whether the selected card was chosen in the deck, and not in the list of all cards. */
  const [isFromDeck, setIsFromDeck] = useState(false);
  /** The deck as it is in the database; null for a new one. */
  const [savedDeck, setSavedDeck] = useState<SavedDeck | null>(null);
  /** Moment of the version the changes are made to. */
  const [basedOn, setBasedOn] = useState<string | null>(null);
  const { entries, isReady: isCollectionReady, setCount, setWanted, wantedCount } = useCollection();
  const router = useRouter();

  const selectedColor = choices.color;
  const activeWork = works.find((work) => work.code === activeWorkCode);
  const limits = useRestrictions();
  const prices = usePrices(hasStarted && activeWork ? [activeWork.code] : []);
  const allDatasets = useMemo(() => activeWork?.datasets ?? [], [activeWork]);
  const datasets = datasetsOf(allDatasets, selectedColor);
  // Nothing means all products. A single one is all there is and goes by its own name.
  const activeDataset = allDatasets.length === 1 ? allDatasets[0] : datasets.find((dataset) => dataset.productKey === activeProduct);
  const availableColors = useMemo(() => {
    const values = new Set(allDatasets.flatMap((dataset) => dataset.colors));
    return ENERGIES.map((energy) => energy.code).filter((code) => values.has(code));
  }, [allDatasets]);
  const deckItems = useMemo(
    () => Object.values(deckEntries).sort((a, b) => a.card.cardNo.localeCompare(b.card.cardNo, "ja")),
    [deckEntries],
  );
  const colors = useMemo(() => deckColors(deckItems), [deckItems]);
  useWorkTheme(activeWork?.code, colors[0]?.code ?? selectedColor);
  const totalCount = useMemo(() => deckItems.reduce((total, item) => total + item.count, 0), [deckItems]);

  const showDeck = useCallback((deck: DeckDraft) => {
    const cards = withoutActionPoints(deck).cards;
    const savedColors = deckColors(cards).filter(({ code }) => code !== ANY_COLOR);
    setDeckName(deck.name);
    setDeckEntries(Object.fromEntries(cards.map((item) => [item.card.image, item])));
    setBasedOn(deck.basedOn);
    // A deck of one color goes on with it.
    setChoices((current) => ({ ...current, color: savedColors.length === 1 ? savedColors[0].code : "" }));
    setActiveWorkCode(deck.seriesCode);
    setHasStarted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const requestedSeries = params.get("series")?.toUpperCase();
    const requestedWork = works.find((work) => work.code === requestedSeries);
    if (requestedWork) {
      setActiveWorkCode(requestedWork.code);
      const requestedColor = params.get("color");
      if (requestedColor && requestedWork.datasets.some((dataset) => dataset.colors.includes(requestedColor))) {
        setChoices((current) => ({ ...current, color: requestedColor }));
      }
    }

    const requestedDeck = params.get("id") ?? "";
    if (!requestedDeck) {
      const draft = loadDraft("");
      if (draft && works.some((work) => work.code === draft.seriesCode)) showDeck(draft);
      return;
    }
    void loadDecks().then((decks) => {
      if (cancelled) return;
      const saved = decks.find((deck) => deck.id === requestedDeck) ?? null;
      const draft = loadDraft(requestedDeck);
      if (!saved && !draft) return;
      setDeckId(requestedDeck);
      setSavedDeck(saved);
      if (draft) showDeck(draft);
      else if (saved) showDeck({ ...saved, basedOn: saved.updatedAt });
    });
    return () => { cancelled = true; };
  }, [showDeck, works]);

  // Changes outlast the page until they are saved or given up.
  const draft = useMemo(
    () => ({ basedOn, cards: deckItems, name: deckName, seriesCode: activeWorkCode }),
    [activeWorkCode, basedOn, deckItems, deckName],
  );
  const isChanged = hasStarted && differs(draft, savedDeck ? withoutActionPoints(savedDeck) : { cards: [], name: DEFAULT_NAME });
  useEffect(() => {
    if (hasStarted) keepDraft(deckId, isChanged ? draft : null);
  }, [deckId, draft, hasStarted, isChanged]);

  useEffect(() => {
    if (!hasStarted || !allDatasets.length) {
      setCards([]);
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    loadCards(activeDataset ? [activeDataset] : allDatasets)
      .then((loaded) => { if (!cancelled) setCards(loaded.filter((card) => !isActionPoint(card))); })
      .catch(() => { if (!cancelled) setLoadError("暂时无法读取卡牌资料。"); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [activeDataset, allDatasets, hasStarted]);

  useEffect(() => {
    if (!hasStarted) return;
    let cancelled = false;
    Promise.all(allDatasets.map(async (dataset) => (
      [dataset.productKey, (await loadCards([dataset])).filter((card) => !isActionPoint(card)).length] as const
    )))
      .then((counts) => { if (!cancelled) setSizes(Object.fromEntries(counts)); })
      .catch(() => undefined); // The list says that the cards cannot be read.
    return () => { cancelled = true; };
  }, [allDatasets, hasStarted]);
  const sized = (dataset: UaDataset) => ({ ...dataset, cardCount: sizes[dataset.productKey] ?? dataset.cardCount });

  const options = useMemo(() => filterOptions(cards), [cards]);
  const applied = useDeferredValue(choices);
  const ownedEntries = ownedOnly ? entries : null;
  const filteredCards = useMemo(() => cards.filter((card) => (
    matchesFilter(card, applied) && (!ownedEntries || (ownedEntries[card.image]?.count || 0) > 0)
  )), [applied, cards, ownedEntries]);
  const sortedCards = useMemo(() => orderByPrice(filteredCards, order, (card) => prices.find(card)?.sell), [filteredCards, order, prices]);

  const energyCurve = useMemo(() => {
    const values = [0, 0, 0, 0, 0, 0];
    for (const item of deckItems) values[Math.min(cardCost(item.card), 5)] += item.count;
    return values;
  }, [deckItems]);
  const maxCurve = Math.max(...energyCurve, 1);
  const exceeded = useMemo(() => exceededLimits(deckItems, limits), [deckItems, limits]);
  const triggerCount = deckItems.filter((item) => item.card.trigger && item.card.trigger !== "-").reduce((total, item) => total + item.count, 0);

  const resetFilters = () => {
    setChoices(NO_FILTER);
    setOwnedOnly(false);
  };

  /** The color, the words searched for and the owned cards stay while products change. */
  const selectProduct = (productKey: string) => {
    if (productKey === (activeDataset?.productKey ?? "")) return;
    setActiveProduct(productKey);
    setCards([]);
    setIsLoading(true);
    setChoices(({ color, query }) => ({ ...NO_FILTER, color, query }));
  };

  const choose = (change: Partial<CardFilter>) => {
    setChoices((current) => ({ ...current, ...change }));
    // A product without the color gives way to all of them.
    if (change.color && activeDataset && !datasetsOf(allDatasets, change.color).includes(activeDataset)) selectProduct("");
  };

  const selectSetupWork = (code: string) => {
    const work = works.find((item) => item.code === code);
    if (!work) return;
    setActiveWorkCode(work.code);
    choose({ color: "" });
  };

  const startBuilding = () => {
    if (!activeWork) return;
    setActiveProduct("");
    setCards([]);
    setIsLoading(true);
    setHasStarted(true);
    setChoices({ ...NO_FILTER, color: selectedColor });
    setOwnedOnly(false);
    const url = new URL(window.location.href);
    url.searchParams.set("series", activeWork.code);
    if (selectedColor) url.searchParams.set("color", selectedColor);
    else url.searchParams.delete("color");
    url.searchParams.delete("id");
    window.history.replaceState({}, "", url);
    window.scrollTo(0, 0);
  };

  const returnToSetup = () => {
    if (totalCount && !window.confirm("重新选择作品会清空当前牌组，是否继续？")) return;
    keepDraft(deckId, null);
    setDeckEntries({});
    setDeckId("");
    setDeckName(DEFAULT_NAME);
    setSavedDeck(null);
    setBasedOn(null);
    setCards([]);
    setNotice("");
    setHasStarted(false);
    resetFilters();
    const url = new URL(window.location.href);
    url.searchParams.delete("id");
    window.history.replaceState({}, "", url);
    window.scrollTo(0, 0);
  };

  const giveUpChanges = () => {
    if (!window.confirm("确定放弃修改吗？")) return;
    keepDraft(deckId, null);
    setNotice("");
    if (savedDeck) showDeck({ ...savedDeck, basedOn: savedDeck.updatedAt });
    else router.push("/decks");
  };

  const clearDeck = () => {
    if (!window.confirm("确定清空牌组吗？")) return;
    setDeckEntries({});
    setNotice("牌组已清空。");
  };

  /** Changes the copies of a card one by one, up to the limit that stands against another. */
  const setCopies = (card: UaCard, count: number) => {
    const copies = deckEntries[card.image]?.count ?? 0;
    const others = deckItems.filter((item) => item.card.image !== card.image);
    let next = Math.max(0, Math.min(copies, Number.isFinite(count) ? count : 0));
    let reached: ReturnType<typeof limitReached> = null;
    while (next < count && !reached) {
      reached = limitReached(next ? [...others, { card, count: next }] : others, card, limits);
      if (!reached) next += 1;
    }
    setDeckEntries((current) => {
      const rest = { ...current };
      delete rest[card.image];
      return next ? { ...rest, [card.image]: { card, count: next } } : rest;
    });
    if (reached) setNotice(`${reached.label} 最多 ${reached.limit} 张。`);
    else if (next > copies) setNotice(`${card.name} 已加入牌组`);
  };
  const closeDetail = useCallback(() => setSelected(null), []);
  const selectFromGrid = useCallback((card: UaCard) => { setIsFromDeck(false); setSelected(card); }, []);

  const addCard = (card: UaCard) => setCopies(card, (deckEntries[card.image]?.count ?? 0) + 1);

  // Cards keep one handler, so adding a card renders only that card.
  const latestAdd = useRef(addCard);
  useEffect(() => { latestAdd.current = addCard; });
  const addFromGrid = useCallback((card: UaCard) => latestAdd.current(card), []);

  const save = async () => {
    if (!totalCount) return setNotice("请先加入至少一张卡牌。");
    if (!activeWork) return setNotice("请选择一个作品。");
    const id = deckId || window.crypto.randomUUID();
    const deck: SavedDeck = {
      id,
      name: deckName.trim() || DEFAULT_NAME,
      seriesCode: activeWork.code,
      seriesName: activeWork.name,
      color: colors[0]?.code,
      cards: deckItems,
      updatedAt: new Date().toISOString(),
    };
    setNotice("正在保存到数据库…");
    try {
      await saveDeck(deck, basedOn).catch((error) => {
        if (!(error instanceof DeckChangedError)) throw error;
        if (!window.confirm("这个牌组已在别处更改，是否覆盖？")) return null;
        return saveDeck(deck, basedOn, true);
      }).then((decks) => {
        if (!decks) return setNotice("");
        keepDraft(deckId, null);
        router.push("/decks");
      });
    } catch {
      setNotice("数据库保存失败，请稍后重试。");
    }
  };

  const exportDeck = async () => {
    if (!totalCount || !activeWork) return setNotice("牌组为空，暂时无法导出。");
    setNotice("正在生成牌组图片…");
    const expanded = deckItems.flatMap((item) => Array.from({ length: item.count }, () => item.card));
    try {
      const images = await Promise.all(expanded.map((card) => loadImage(cardImageUrl(card))));
      const canvas = document.createElement("canvas");
      canvas.width = 1680;
      canvas.height = 214 + Math.ceil(images.length / 10) * 217;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      const theme = getComputedStyle(document.querySelector(".builder") ?? document.body);
      context.fillStyle = theme.getPropertyValue("--fill") || "#262b36";
      context.fillRect(0, 0, canvas.width, 160);
      context.fillStyle = "#ffffff";
      context.font = "700 28px sans-serif";
      context.fillText(`${SITE_NAME} · UNION ARENA`, 52, 52);
      context.font = "800 46px sans-serif";
      context.fillText(deckName.trim() || DEFAULT_NAME, 52, 105);
      context.font = "22px sans-serif";
      context.fillText(`${activeWork.name} · ${colors.map(({ code }) => energyLabel(code)).join("、")} · ${totalCount}/${DECK_SIZE} 张`, 52, 142);
      const cardWidth = 145;
      const cardHeight = 203;
      const gap = 14;
      images.forEach((image, index) => {
        const column = index % 10;
        const row = Math.floor(index / 10);
        context.drawImage(image, 52 + column * (cardWidth + gap), 176 + row * (cardHeight + gap), cardWidth, cardHeight);
      });
      canvas.toBlob((blob) => {
        if (!blob) return setNotice("导出失败，请重试。");
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${deckName.trim() || "ua-deck"}.png`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setNotice("牌组图片已生成。");
      }, "image/png");
    } catch {
      setNotice("导出失败，请重试。");
    }
  };

  if (!hasStarted) {
    return (
      <>
        <header className="page-header"><h1>新建牌組</h1></header>
        <div className="deck-setup">
          <section aria-labelledby="deck-setup-work-title">
            <h2 id="deck-setup-work-title">选择作品</h2>
            <div className="series-picker">
              {works.map((work) => (
                <button
                  className={`series-choice${work.code === activeWorkCode ? " is-selected" : ""}`}
                  key={work.code}
                  style={workPalette(work.code)}
                  type="button"
                  aria-pressed={work.code === activeWorkCode}
                  onClick={() => selectSetupWork(work.code)}
                >
                  <span className="series-choice__art"><img src={smallCover(work.image)} alt="" loading="lazy" decoding="async" /><i><Icon name="check" /></i></span>
                  <strong>{work.name}</strong>
                  <small>{work.datasets.reduce((total, dataset) => total + dataset.cardCount, 0)} 张</small>
                </button>
              ))}
            </div>
          </section>
        </div>
        <footer className="setup-bar">
          <strong>{activeWork ? activeWork.name : "选择作品"}</strong>
          <EnergyChoice available={availableColors} canClear showAll value={selectedColor} onChange={(color) => choose({ color })} />
          <button className="button button--prominent" type="button" disabled={!activeWork} onClick={startBuilding}>选择卡牌<Icon name="forward" /></button>
        </footer>
      </>
    );
  }

  return (
    <div className="builder">
      <section className="builder__main">
        <header className="page-header">
          <h1>{activeWork?.name}</h1>
          <button className="button" type="button" onClick={returnToSetup}>更改作品</button>
          {deckId && isChanged && <button className="button" type="button" onClick={giveUpChanges}>放弃修改</button>}
        </header>

        <div className="toolbar">
          <ProductTabs activeKey={activeDataset?.productKey} cardCount={allDatasets.map(sized).reduce((total, dataset) => total + dataset.cardCount, 0)} datasets={datasets.map(sized)} onSelect={selectProduct} />
          <CardFilterBar colors={availableColors} fields={["category", "rarity", "energy", "trigger"]} filter={choices} isFiltered={isFiltering(choices) || ownedOnly} onChange={choose} onReset={resetFilters} options={options}>
            <FilterToggle checked={ownedOnly} onChange={setOwnedOnly}>已拥有</FilterToggle>
          </CardFilterBar>
        </div>

        <div className="card-area">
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
                <CardGrid cards={sortedCards} listKey={[activeDataset?.productKey, ...Object.values(applied), ownedOnly, order].join("|")}>
                  {(card) => <BuilderCard card={card} key={card.image} limit={limits.get(cardNumber(card))} onAdd={addFromGrid} onSelect={selectFromGrid} owned={isCollectionReady ? entries[card.image]?.count ?? 0 : null} price={prices.find(card)?.sell ?? null} quantity={deckEntries[card.image]?.count || 0} />}
                </CardGrid>
              ) : (
                <div className="placeholder"><h2>暂无符合条件的卡牌</h2></div>
              )}
            </>
          )}
        </div>
      </section>

      {isEditorOpen && <div className="deck-editor-backdrop" role="presentation" onClick={() => setIsEditorOpen(false)} />}
      <aside className="deck-editor" aria-label="牌组编辑器" data-open={isEditorOpen || undefined}>
        <button className="deck-editor__handle" type="button" aria-expanded={isEditorOpen} aria-controls="deck-editor-body" onClick={() => setIsEditorOpen((value) => !value)}>
          <EnergyTokens codes={colors.map(({ code }) => code)} /><span>{deckName}</span><strong>{totalCount} / {DECK_SIZE} 张</strong><Icon name="up" />
        </button>
        <div className="deck-editor__scroll" id="deck-editor-body">
          <input className="deck-name" aria-label="牌组名称" value={deckName} maxLength={40} onChange={(event) => setDeckName(event.target.value)} />
          <div className="deck-count"><strong>{totalCount}</strong><span>/ {DECK_SIZE} 张</span></div>
          <div className="deck-progress"><i style={{ width: `${Math.min(totalCount / DECK_SIZE, 1) * 100}%` }} /></div>
          {colors.length > 0 && <div className="deck-facts deck-facts--colors">{colors.map(({ code, count }) => <span key={code}><EnergyToken code={code} /><span className="sr-only">{energyLabel(code)}</span><strong>{count}</strong></span>)}</div>}
          <div className="deck-facts"><span>触发 <strong>{triggerCount}</strong></span><span>种类 <strong>{deckItems.length}</strong></span><span>售价合计 <strong>{formatYen(prices.total(deckItems))}</strong></span></div>
          <div className="deck-facts">{triggerLimits(deckItems).map(({ count, label, limit }) => <span key={label}>{label} <strong>{count} / {limit}</strong></span>)}</div>
          {exceeded.length > 0 && (
            <section className="deck-exceeded" aria-label="超出上限">
              <h3>超出上限</h3>
              {exceeded.map(({ count, label, limit }) => <p key={label}><span>{label}</span><strong>{count} / {limit} 张</strong></p>)}
            </section>
          )}
          <div className="energy-curve" role="img" aria-label="能量曲线">
            {energyCurve.map((value, index) => <span key={index}><strong>{value}</strong><i style={{ height: `${Math.max((value / maxCurve) * 42, value ? 5 : 2)}px` }} /><small>{index === 5 ? "5+" : index}</small></span>)}
          </div>
          {deckItems.length ? (
            <div className="deck-list">
              {deckItems.map((item) => (
                <div key={item.card.image}>
                  <button className="deck-list__card" type="button" onClick={() => setCopies(item.card, item.count - 1)} aria-label={`移除一张 ${item.card.name}`} title={`${cardNumber(item.card)} ${item.card.name}`}><img src={cardThumbnailUrl(item.card)} alt="" decoding="async" /><span>×{item.count}</span></button>
                  <button className="deck-list__info" type="button" onClick={() => { setIsFromDeck(true); setSelected(item.card); }} aria-label={`查看${item.card.name}卡牌详情`} title="卡牌详情"><Icon name="info" /></button>
                </div>
              ))}
            </div>
          ) : (
            <div className="placeholder placeholder--small"><p>暂无卡牌</p></div>
          )}
        </div>
        <div className="deck-editor__actions">
          {notice && <p role="status">{notice}</p>}
          <button className="button" type="button" disabled={!totalCount} onClick={clearDeck}>清空</button>
          <button className="button" type="button" onClick={exportDeck}>导出图片</button>
          <button className="button button--prominent" type="button" onClick={save}>保存</button>
        </div>
      </aside>
      {selected && activeWork && (
        <CardDetail
          card={selected}
          cards={isFromDeck ? deckItems.map((item) => item.card) : sortedCards}
          inDeck={deckEntries[selected.image]?.count ?? 0}
          onClose={closeDetail}
          onDeck={(count) => setCopies(selected, count)}
          onOwned={(count) => setCount(selected, count, activeWork)}
          onSelect={setSelected}
          onWanted={(count) => setWanted(selected, count, activeWork)}
          owned={isCollectionReady ? entries[selected.image]?.count ?? 0 : null}
          wanted={isCollectionReady ? wantedCount(selected) : null}
          workCode={activeWork.code}
        />
      )}
    </div>
  );
}
