"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cardImageUrl, cardThumbnailUrl } from "../card-image";
import type { UaCard } from "../cards/CardCatalog";
import { cardColor } from "../cards/card-search";
import { CountStepper } from "../collection/CollectionCard";
import { PriceTable } from "../prices/PriceTable";
import { energyPalette, EnergyValue, Rarity } from "./energy";
import { Icon } from "./Icon";
import { useSheetDrag } from "./sheet-drag";

/** Matches the `sink` animation. */
const CLOSING_TIME = 160;

export function CardDetail({ card, inDeck, onClose: onClosed, onDeck, onOwned, onWanted, owned, wanted, workCode }: {
  card: UaCard;
  /** Copies in the deck that is being built. */
  inDeck?: number;
  onClose: () => void;
  onDeck?: (count: number) => void;
  onOwned: (count: number) => void;
  onWanted: (count: number) => void;
  /** Copies in the collection; null until they are known. */
  owned: number | null;
  /** Copies still to find; null until they are known. */
  wanted: number | null;
  workCode: string;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const [isClosing, setIsClosing] = useState(false);
  const onClose = useCallback(() => setIsClosing(true), []);
  useSheetDrag(sheet, onClose);

  useEffect(() => {
    if (!isClosing) return;
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(onClosed, isStill ? 0 : CLOSING_TIME);
    return () => window.clearTimeout(timer);
  }, [isClosing, onClosed]);

  useEffect(() => {
    const opener = document.activeElement;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    document.documentElement.classList.add("has-sheet");
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.documentElement.classList.remove("has-sheet");
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [onClose]);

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

  return (
    <div className="sheet-backdrop" data-closing={isClosing || undefined} role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section
        ref={sheet}
        className="card-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-sheet-title"
      >
        <div className="card-sheet__scroll">
          <div className="card-sheet__image" style={energyPalette(cardColor(card))}><img src={cardImageUrl(card)} alt={`${card.cardNo} ${card.name}`} width="600" height="838" style={{ backgroundImage: `url("${cardThumbnailUrl(card)}")` }} /></div>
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
    </div>
  );
}
