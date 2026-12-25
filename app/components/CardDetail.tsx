"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cardImageUrl, cardThumbnailUrl } from "../card-image";
import type { UaCard } from "../cards/CardCatalog";
import { cardColor } from "../cards/card-search";
import { CountStepper } from "../collection/CollectionCard";
import { PriceTable } from "../prices/PriceTable";
import { energyPalette, EnergyValue, Rarity } from "./energy";
import { Icon } from "./Icon";
import { useSheetDrag, useSwipe } from "./sheet-drag";

/** Matches the `sink` animation. */
const CLOSING_TIME = 160;

export function CardDetail({ card, cards, inDeck, onClose: onClosed, onDeck, onOwned, onSelect, onWanted, owned, wanted, workCode }: {
  card: UaCard;
  /** The list the card was chosen from, in the order shown. */
  cards: UaCard[];
  /** Copies in the deck that is being built. */
  inDeck?: number;
  onClose: () => void;
  onDeck?: (count: number) => void;
  onOwned: (count: number) => void;
  /** Another card of the list. */
  onSelect: (card: UaCard) => void;
  onWanted: (count: number) => void;
  /** Copies in the collection; null until they are known. */
  owned: number | null;
  /** Copies still to find; null until they are known. */
  wanted: number | null;
  workCode: string;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [isEnlarged, setIsEnlarged] = useState(false);
  const onClose = useCallback(() => setIsClosing(true), []);
  useSheetDrag(sheet, onClose);

  useEffect(() => {
    if (!isClosing) return;
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(onClosed, isStill ? 0 : CLOSING_TIME);
    return () => window.clearTimeout(timer);
  }, [isClosing, onClosed]);

  // A card that has left the list, such as one no longer owned, keeps its place in it.
  const index = cards.findIndex((item) => item.image === card.image);
  const [place, setPlace] = useState(index);
  const previous = cards[(index < 0 ? place : index) - 1];
  const next = cards[index < 0 ? place : index + 1];
  const step = useCallback((direction: -1 | 1) => {
    const target = direction < 0 ? previous : next;
    if (!target) return;
    setPlace(cards.indexOf(target));
    onSelect(target);
    scroller.current?.scrollTo(0, 0);
  }, [cards, next, onSelect, previous]);
  useSwipe(sheet, step);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (isEnlarged) setIsEnlarged(false);
        else onClose();
      }
      if (event.target instanceof HTMLInputElement || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [isEnlarged, onClose, step]);

  useEffect(() => {
    const opener = document.activeElement;
    document.documentElement.classList.add("has-sheet");
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      document.documentElement.classList.remove("has-sheet");
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  const facts = [
    ["颜色 / 能量", <EnergyValue key="energy" value={card.needEnergy} />],
    ["AP", card.ap],
    ["BP", card.bp],
    ["类型", card.category],
  ] as const;
  const details = [
    ["特征", card.attributes],
    ["产生能量", card.generatedEnergy?.join(" · ")],
    ["效果", card.effect],
    ["触发", card.trigger],
  ];

  // Another card begins with its thumbnail, not with the picture of the last one.
  const picture = <img key={card.image} src={cardImageUrl(card)} alt={`${card.cardNo} ${card.name}`} width="600" height="838" style={{ backgroundImage: `url("${cardThumbnailUrl(card)}")` }} />;

  return (
    <div className="sheet-backdrop" data-closing={isClosing || undefined} role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section
        ref={sheet}
        className="card-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-sheet-title"
      >
        <div className="card-sheet__scroll" ref={scroller}>
          <div className="card-sheet__image" style={energyPalette(cardColor(card))}>
            <div className="card-sheet__picture">
              <button className="card-sheet__enlarge" type="button" aria-label="放大图片" onClick={() => setIsEnlarged(true)}>{picture}</button>
              <button className="card-sheet__step round-button" type="button" aria-label="上一张" disabled={!previous} onClick={() => step(-1)}><Icon name="back" /></button>
              <button className="card-sheet__step round-button" type="button" aria-label="下一张" disabled={!next} onClick={() => step(1)}><Icon name="forward" /></button>
            </div>
          </div>
          <div className="card-sheet__content">
            <p className="card-sheet__number">{card.cardNo}{card.rarity && <Rarity value={card.rarity} />}</p>
            <h2 id="card-sheet-title">{card.name}</h2>
            {card.ruby && <p className="card-sheet__ruby">{card.ruby}</p>}
            <div className="card-facts">
              {facts.map(([label, value]) => <span key={label}><small>{label}</small><strong>{value || "-"}</strong></span>)}
            </div>
            <div className="card-sheet__counts">
              {onDeck && <div><span>牌组</span><CountStepper count={inDeck ?? 0} kind="牌组" onCount={onDeck} title={card.name} /></div>}
              <div><span>拥有</span><CountStepper count={owned ?? 0} isDisabled={owned === null} onCount={onOwned} title={card.name} /></div>
              <div><span>想要</span><CountStepper count={wanted ?? 0} isDisabled={wanted === null} kind="想要" onCount={onWanted} title={card.name} /></div>
            </div>
            <PriceTable card={card} workCode={workCode} />
            <dl className="card-details">
              {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "-"}</dd></div>)}
            </dl>
            <div className="card-sheet__links">
              <a className="button" href={card.detailOfficialUrl} target="_blank" rel="noreferrer">官方資料<Icon name="external" /></a>
            </div>
          </div>
        </div>
        <button ref={closeButton} className="card-sheet__close round-button" type="button" aria-label="关闭卡牌详情" onClick={onClose}><Icon name="close" /></button>
      </section>
      {isEnlarged && <button className="card-enlarged" type="button" aria-label="关闭图片" onClick={() => setIsEnlarged(false)}>{picture}</button>}
    </div>
  );
}
