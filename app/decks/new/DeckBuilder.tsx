"use client";

import { useRouter } from "next/navigation";
import { ENERGIES, EnergyChoice, EnergyToken, EnergyTokens, energyLabel } from "../../components/energy";
import { FilterBar, FilterSelect, FilterToggle, ProductTabs } from "../../components/FilterBar";
import { Icon } from "../../components/Icon";
import { useWorkTheme } from "../../components/WorkTheme";
import { workPalette } from "../../components/work-theme";
import { smallCover } from "../../series-data";
import { SITE_NAME } from "../../site";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { UaCard, UaDataset, UaWork } from "../../cards/CardCatalog";
import { cardImageUrl, cardThumbnailUrl } from "../../card-image";
import { CardGrid, CardImage, CardNumber, CardPrice } from "../../cards/CardGrid";
import { ANY_COLOR, cardCost, hasColor, isActionPoint, searchText, unique } from "../../cards/card-search";
import { loadCards } from "../../cards/card-source";
import { orderByPrice, type PriceOrder } from "../../prices/price-order";
import { PriceSort } from "../../prices/PriceSort";
import { PriceSource } from "../../prices/PriceSource";
import { formatYen } from "../../prices/shop-offers";
import { usePrices } from "../../prices/use-prices";
import { useRestrictions } from "../../rules/use-restrictions";
import { deckColors } from "../deck-colors";
import { cardNumber, DECK_SIZE, exceededLimits, limitReached, triggerLimits } from "../deck-rules";
import { loadDecks, storeDecks, type SavedDeck, type SavedDeckCard } from "../deck-storage";

const BuilderCard = memo(function BuilderCard({ card, limit, onAdd, price, quantity }: { card: UaCard; limit?: number; onAdd: (card: UaCard) => void; price: number | null; quantity: number }) {
  return (
    <button className="card" type="button" onClick={() => onAdd(card)} aria-label={`加入 ${card.name}`}>
      <span className="card__image">
        <CardImage card={card} />
        {limit !== undefined && <span className="card__limit">限 {limit}</span>}
        {quantity > 0 && <span className="card__count">×{quantity}</span>}
        <span className="card__add"><Icon name="plus" /></span>
      </span>
      <strong>{card.name}</strong>
      <CardNumber card={card} />
      <CardPrice value={price} />
    </button>
  );
});

/** Products with cards of a color; all of them without one. */
function datasetsOf(datasets: UaDataset[], color: string) {
  return datasets.filter(({ colors }) => !color || !colors.length || colors.includes(color) || colors.includes(ANY_COLOR));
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
  const [selectedColor, setSelectedColor] = useState("");
  const [activeProduct, setActiveProduct] = useState("");
  const [cards, setCards] = useState<UaCard[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [rarity, setRarity] = useState("all");
  const [parallelOnly, setParallelOnly] = useState(false);
  const [order, setOrder] = useState<PriceOrder>("none");
  const [deckName, setDeckName] = useState("我的牌組");
  const [deckId, setDeckId] = useState("");
  const [deckEntries, setDeckEntries] = useState<Record<string, SavedDeckCard>>({});
  const [notice, setNotice] = useState("");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const router = useRouter();

  const activeWork = works.find((work) => work.code === activeWorkCode);
  const limits = useRestrictions();
  const prices = usePrices(hasStarted && activeWork ? [activeWork.code] : []);
  const allDatasets = useMemo(() => activeWork?.datasets ?? [], [activeWork]);
  const datasets = datasetsOf(allDatasets, selectedColor);
  const activeDataset = datasets.find((dataset) => dataset.productKey === activeProduct) ?? datasets[0];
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

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const requestedSeries = params.get("series")?.toUpperCase();
    const requestedWork = works.find((work) => work.code === requestedSeries);
    if (requestedWork) {
      setActiveWorkCode(requestedWork.code);
      setActiveProduct(requestedWork.datasets[0]?.productKey ?? "");
      const requestedColor = params.get("color");
      if (requestedColor && requestedWork.datasets.some((dataset) => dataset.colors.includes(requestedColor))) {
        setSelectedColor(requestedColor);
      }
    }

    const requestedDeck = params.get("id");
    if (!requestedDeck) return;
    void loadDecks().then((decks) => {
      const saved = decks.find((deck) => deck.id === requestedDeck);
      if (!saved || cancelled) return;
      const savedWork = works.find((work) => work.code === saved.seriesCode);
      const savedCards = saved.cards.filter((item) => !isActionPoint(item.card));
      const savedColors = deckColors(savedCards).filter(({ code }) => code !== ANY_COLOR);
      const savedColor = savedColors.length === 1 ? savedColors[0].code : "";
      const savedProductKey = saved.cards[0]?.card.image.split("/")[2];
      setDeckId(saved.id);
      setDeckName(saved.name);
      setDeckEntries(Object.fromEntries(savedCards.map((item) => [item.card.image, item])));
      setSelectedColor(savedColor);
      setHasStarted(true);
      if (savedWork) {
        const compatibleDatasets = datasetsOf(savedWork.datasets, savedColor);
        setActiveWorkCode(savedWork.code);
        setActiveProduct(
          compatibleDatasets.find((dataset) => dataset.productKey === savedProductKey)?.productKey
            ?? compatibleDatasets[0]?.productKey
            ?? savedWork.datasets[0]?.productKey
            ?? "",
        );
      }
    });
    return () => { cancelled = true; };
  }, [works]);

  useEffect(() => {
    if (!hasStarted || !activeDataset) {
      setCards([]);
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    loadCards([activeDataset])
      .then((loaded) => { if (!cancelled) setCards(loaded.filter((card) => !isActionPoint(card))); })
      .catch(() => { if (!cancelled) setLoadError("暂时无法读取这个产品的卡牌资料。"); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [activeDataset, hasStarted]);

  const categoryOptions = useMemo(() => unique(cards.map((card) => card.category)), [cards]);
  const rarityOptions = useMemo(() => unique(cards.map((card) => card.rarity)), [cards]);
  const needle = useDeferredValue(query).trim().toLocaleLowerCase("ja");
  const filteredCards = useMemo(() => cards.filter((card) => (
    (!needle || searchText(card).includes(needle)) &&
    (category === "all" || card.category === category) &&
    (!selectedColor || hasColor(card, selectedColor)) &&
    (rarity === "all" || card.rarity === rarity) &&
    (!parallelOnly || card.rarity?.includes("★") || card.imageFileName.includes("_p"))
  )), [cards, category, needle, parallelOnly, rarity, selectedColor]);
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
    setQuery("");
    setCategory("all");
    setRarity("all");
    setParallelOnly(false);
  };

  const selectProduct = (productKey: string) => {
    if (productKey === activeDataset?.productKey) return;
    setActiveProduct(productKey);
    setCards([]);
    setIsLoading(true);
    resetFilters();
  };

  /** The color stays while products change; a product without it gives way to one that has it. */
  const chooseColor = (code: string) => {
    setSelectedColor(code);
    const available = datasetsOf(allDatasets, code);
    if (activeDataset && !available.includes(activeDataset)) selectProduct(available[0]?.productKey ?? "");
  };

  const selectSetupWork = (code: string) => {
    const work = works.find((item) => item.code === code);
    if (!work) return;
    setActiveWorkCode(work.code);
    setActiveProduct(work.datasets[0]?.productKey ?? "");
    setSelectedColor("");
  };

  const startBuilding = () => {
    if (!activeWork || !activeDataset) return;
    setActiveProduct(activeDataset.productKey);
    setCards([]);
    setIsLoading(true);
    setHasStarted(true);
    resetFilters();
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
    setDeckEntries({});
    setDeckId("");
    setCards([]);
    setNotice("");
    setHasStarted(false);
    resetFilters();
    const url = new URL(window.location.href);
    url.searchParams.delete("id");
    window.history.replaceState({}, "", url);
    window.scrollTo(0, 0);
  };

  const addCard = (card: UaCard) => {
    const reached = limitReached(deckItems, card, limits);
    if (reached) return setNotice(`${reached.label} 最多 ${reached.limit} 张。`);
    setDeckEntries((current) => ({
      ...current,
      [card.image]: { card, count: (current[card.image]?.count || 0) + 1 },
    }));
    setNotice(`${card.name} 已加入牌组`);
  };

  // Cards keep one handler, so adding a card renders only that card.
  const latestAdd = useRef(addCard);
  useEffect(() => { latestAdd.current = addCard; });
  const addFromGrid = useCallback((card: UaCard) => latestAdd.current(card), []);

  const removeCard = (image: string) => {
    setDeckEntries((current) => {
      const item = current[image];
      if (!item) return current;
      const next = { ...current };
      if (item.count <= 1) delete next[image];
      else next[image] = { ...item, count: item.count - 1 };
      return next;
    });
  };

  const saveDeck = async () => {
    if (!totalCount) return setNotice("请先加入至少一张卡牌。");
    if (!activeWork) return setNotice("请选择一个作品。");
    const id = deckId || window.crypto.randomUUID();
    const deck: SavedDeck = {
      id,
      name: deckName.trim() || "我的牌組",
      seriesCode: activeWork.code,
      seriesName: activeWork.name,
      color: colors[0]?.code,
      cards: deckItems,
      updatedAt: new Date().toISOString(),
    };
    setNotice("正在保存到数据库…");
    try {
      const saved = await loadDecks();
      await storeDecks([deck, ...saved.filter((item) => item.id !== id)]);
      router.push("/decks");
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
      context.fillText(deckName.trim() || "我的牌組", 52, 105);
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
          <EnergyChoice available={availableColors} canClear showAll value={selectedColor} onChange={chooseColor} />
          <button className="button button--prominent" type="button" disabled={!activeWork} onClick={startBuilding}>选择卡牌<Icon name="forward" /></button>
        </footer>
      </>
    );
  }

  const isFiltered = Boolean(query || selectedColor) || category !== "all" || rarity !== "all" || parallelOnly;

  return (
    <div className="builder">
      <section className="builder__main">
        <header className="page-header">
          <h1>{activeWork?.name}</h1>
          <button className="button" type="button" onClick={returnToSetup}>更改作品</button>
        </header>

        <div className="toolbar">
          <ProductTabs activeKey={activeDataset?.productKey} datasets={datasets} onSelect={selectProduct} />
          <FilterBar query={query} setQuery={setQuery} placeholder="卡名、编号或效果" isFiltered={isFiltered} onReset={() => { resetFilters(); setSelectedColor(""); }}>
            <EnergyChoice available={availableColors} canClear value={selectedColor} onChange={chooseColor} />
            <FilterSelect label="卡牌类型" allLabel="全部类型" options={categoryOptions} value={category} onChange={setCategory} />
            <FilterSelect label="稀有度" allLabel="全部稀有度" options={rarityOptions} value={rarity} onChange={setRarity} />
            <FilterToggle checked={parallelOnly} onChange={setParallelOnly}>平行卡</FilterToggle>
          </FilterBar>
        </div>

        <div className="card-area">
          {isLoading ? (
            <div className="placeholder" role="status"><span className="spinner" /><p>正在读取卡牌资料</p></div>
          ) : loadError ? (
            <div className="placeholder"><h2>卡牌资料读取失败</h2><p>{loadError}</p></div>
          ) : (
            <>
              <div className="result-bar">
                <p className="result-line">{activeDataset?.setCode} · <strong>{filteredCards.length}</strong> / {cards.length} 张<PriceSource prices={prices} /></p>
                <PriceSort value={order} onChange={setOrder} />
              </div>
              {filteredCards.length ? (
                <CardGrid cards={sortedCards} listKey={[activeDataset?.productKey, selectedColor, needle, category, rarity, parallelOnly, order].join("|")}>
                  {(card) => <BuilderCard card={card} key={card.image} limit={limits.get(cardNumber(card))} onAdd={addFromGrid} price={prices.find(card)?.sell ?? null} quantity={deckEntries[card.image]?.count || 0} />}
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
              {deckItems.map((item) => <button key={item.card.image} type="button" onClick={() => removeCard(item.card.image)} aria-label={`移除一张 ${item.card.name}`}><img src={cardThumbnailUrl(item.card)} alt="" decoding="async" /><span>×{item.count}</span></button>)}
            </div>
          ) : (
            <div className="placeholder placeholder--small"><p>暂无卡牌</p></div>
          )}
        </div>
        <div className="deck-editor__actions">
          {notice && <p role="status">{notice}</p>}
          <button className="button" type="button" onClick={() => { setDeckEntries({}); setNotice("牌组已清空。"); }}>清空</button>
          <button className="button" type="button" onClick={exportDeck}>导出图片</button>
          <button className="button button--prominent" type="button" onClick={saveDeck}>保存</button>
        </div>
      </aside>
    </div>
  );
}
