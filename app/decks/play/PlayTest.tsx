"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cardThumbnailUrl } from "../../card-image";
import type { UaCard } from "../../cards/CardCatalog";
import { isActionPoint } from "../../cards/card-search";
import { useCollection } from "../../collection/use-collection";
import { CardDetail } from "../../components/CardDetail";
import { Icon } from "../../components/Icon";
import { useWorkTheme } from "../../components/WorkTheme";
import { deckColors } from "../deck-colors";
import type { SavedDeck } from "../deck-storage";
import { useDecks } from "../use-decks";
import { drawCard, HAND_SIZE, keepHand, LIFE_SIZE, redraw, startGame, type Game } from "./draw";
import { DrawChances } from "./DrawChances";

type Copy = { card: UaCard; id: string };

export function PlayTest() {
  const { decks, isReady, requested } = useDecks();
  const deck = decks.find((item) => item.id === requested);
  useWorkTheme(deck?.seriesCode, deckColors(deck?.cards ?? [])[0]?.code);

  if (!deck) {
    return (
      <>
        <header className="page-header"><h1>试玩</h1></header>
        <div className="placeholder" role="status">{isReady ? <h2>暂无牌组</h2> : <span className="spinner" />}</div>
      </>
    );
  }
  return <DeckTable deck={deck} />;
}

function DeckTable({ deck }: { deck: SavedDeck }) {
  const items = useMemo(() => deck.cards.filter((item) => !isActionPoint(item.card)), [deck]);
  const cards = useMemo(() => items.map((item) => item.card), [items]);
  const copies = useMemo(
    () => items.flatMap(({ card, count }) => Array.from({ length: count }, (_, index): Copy => ({ card, id: `${card.image}-${index}` }))),
    [items],
  );
  const { entries, isReady, setCount, setWanted, wantedCount } = useCollection();
  const [game, setGame] = useState<Game<Copy> | null>(null);
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<UaCard | null>(null);
  const closeDetail = useCallback(() => setSelected(null), []);

  const start = useCallback(() => {
    setGame(startGame(copies));
    setTurned(new Set());
  }, [copies]);
  // Dealt in the browser: a shuffle on the server would not match.
  useEffect(start, [start]);

  const isPlayable = copies.length >= HAND_SIZE + LIFE_SIZE;
  const isKept = Boolean(game?.life.length);

  return (
    <>
      <header className="page-header">
        <h1>{deck.name}</h1>
        <p className="stat-line">
          <span>手牌 <strong>{game?.hand.length ?? "-"}</strong> 张</span>
          <span>生命 <strong>{game?.life.length ?? "-"}</strong> 张</span>
          <span>牌库 <strong>{game?.deck.length ?? "-"}</strong> 张</span>
        </p>
        <div className="page-header__actions"><Link className="button" href="/decks"><Icon name="back" />我的牌組</Link></div>
      </header>

      {!isPlayable ? (
        <div className="placeholder"><h2>牌组至少需要 {HAND_SIZE + LIFE_SIZE} 张卡牌</h2></div>
      ) : (
        <>
          <div className="play-actions">
            <button className="button" type="button" onClick={start}>重新开局</button>
            <button className="button" type="button" disabled={!game || game.isRedrawn || isKept} onClick={() => setGame((current) => current && redraw(current))}>重抽手牌</button>
            {isKept
              ? <button className="button button--prominent" type="button" disabled={!game?.deck.length} onClick={() => setGame((current) => current && drawCard(current))}>抽 1 张</button>
              : <button className="button button--prominent" type="button" disabled={!game} onClick={() => setGame((current) => current && keepHand(current))}>保留手牌</button>}
          </div>
          <section className="play-zone" aria-labelledby="hand-title">
            <h2 id="hand-title">手牌</h2>
            <div className="play-cards">
              {game?.hand.map(({ card, id }) => <button key={id} type="button" onClick={() => setSelected(card)} aria-label={`查看${card.name}卡牌详情`}><img src={cardThumbnailUrl(card)} alt="" decoding="async" /></button>)}
            </div>
          </section>
          <section className="play-zone" aria-labelledby="life-title">
            <h2 id="life-title">生命</h2>
            <div className="play-cards">
              {Array.from({ length: LIFE_SIZE }, (_, index) => {
                const copy = game?.life[index];
                if (!copy) return <span className="play-cards__empty" key={index} />;
                const { card, id } = copy;
                return turned.has(id)
                  ? <button key={index} type="button" onClick={() => setSelected(card)} aria-label={`查看${card.name}卡牌详情`}><img src={cardThumbnailUrl(card)} alt="" decoding="async" /></button>
                  : <button className="play-cards__back" key={index} type="button" onClick={() => setTurned((current) => new Set(current).add(id))} aria-label={`翻开第 ${index + 1} 张生命`} />;
              })}
            </div>
          </section>
          <DrawChances items={items} />
        </>
      )}
      {selected && (
        <CardDetail
          card={selected}
          cards={cards}
          onClose={closeDetail}
          onOwned={(count) => setCount(selected, count, { code: deck.seriesCode, name: deck.seriesName })}
          onSelect={setSelected}
          onWanted={(count) => setWanted(selected, count, { code: deck.seriesCode, name: deck.seriesName })}
          owned={isReady ? entries[selected.image]?.count ?? 0 : null}
          wanted={isReady ? wantedCount(selected) : null}
          workCode={deck.seriesCode}
        />
      )}
    </>
  );
}
