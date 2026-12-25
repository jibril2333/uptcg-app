"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { cardThumbnailUrl } from "../card-image";
import { energyPalette, EnergyTokens } from "../components/energy";
import { Icon } from "../components/Icon";
import { formatYen } from "../prices/shop-offers";
import { useRestrictions } from "../rules/use-restrictions";
import { ActionPoints } from "./ActionPoints";
import { deckColors } from "./deck-colors";
import { DECK_SIZE, exceededLimits } from "./deck-rules";
import { draftIds, keepDraft } from "./deck-draft";
import { deckCardCount, loadDecks, removeDeck, type SavedDeck } from "./deck-storage";
import type { NeededCard } from "./shortage";
import { useShortage, type CardSources } from "./use-shortage";

const countMissing = (cards: NeededCard[]) => cards.reduce((total, item) => total + item.missing, 0);

export function DeckLibrary({ sources }: { sources: CardSources }) {
  const [decks, setDecks] = useState<SavedDeck[]>([]);
  const [query, setQuery] = useState("");
  const [isReady, setIsReady] = useState(false);
  /** Decks with changes that this browser keeps. */
  const [unsaved, setUnsaved] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    void loadDecks().then((value) => {
      if (cancelled) return;
      setDecks(value);
      setUnsaved(draftIds());
    }).finally(() => {
      if (!cancelled) setIsReady(true);
    });
    return () => { cancelled = true; };
  }, []);

  const filteredDecks = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return decks.filter((deck) => [deck.name, deck.seriesName, deck.seriesCode].join(" ").toLocaleLowerCase().includes(needle));
  }, [decks, query]);

  const { compare, cost, prices } = useShortage(decks, sources);
  const limits = useRestrictions();
  const needed = isReady ? compare(decks) : null;

  const remove = async (id: string) => {
    if (!window.confirm("确定删除这个牌组吗？")) return;
    const previous = decks;
    setDecks(decks.filter((deck) => deck.id !== id));
    try {
      setDecks(await removeDeck(id));
      keepDraft(id, null);
    } catch {
      setDecks(previous);
      window.alert("数据库保存失败，请稍后重试。");
    }
  };

  return (
    <>
      <header className="page-header">
        <h1>我的牌組</h1>
        <p className="stat-line"><span><strong>{isReady ? decks.length : "-"}</strong> 副</span><Link href="/decks/missing" prefetch={false}>缺卡 {needed ? countMissing(needed) : "-"} 张</Link></p>
        <div className="page-header__actions">
          <label className="search-field">
            <Icon name="search" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="牌组名称或作品" aria-label="搜索牌组" />
          </label>
          <Link className="button button--prominent" href="/decks/new"><Icon name="plus" />新建牌組</Link>
        </div>
      </header>

      <section className="deck-library">
        {!isReady ? (
          <div className="placeholder" role="status"><span className="spinner" /><p>正在读取牌组</p></div>
        ) : filteredDecks.length ? (
          <div className="deck-grid">
            {filteredDecks.map((deck) => {
              const colors = deckColors(deck.cards).map(({ code }) => code);
              const lacking = compare([deck]);
              return <article className="deck-card" key={deck.id} style={energyPalette(colors[0])}>
                <Link className="deck-card__cover" href={`/decks/new?id=${encodeURIComponent(deck.id)}&series=${deck.seriesCode}`} prefetch={false} aria-label={`编辑${deck.name}`}>
                  {deck.cards.slice(0, 4).map((item, index) => (
                    <img key={`${item.card.image}-${index}`} src={cardThumbnailUrl(item.card)} alt="" loading="lazy" decoding="async" />
                  ))}
                </Link>
                <div className="deck-card__body">
                  <EnergyTokens codes={colors} />
                  <div><h2><span>{deck.name}</span>{exceededLimits(deck.cards, limits).length > 0 && <b className="deck-card__alert">超出上限</b>}{unsaved.includes(deck.id) && <b className="deck-card__alert">未保存</b>}</h2><p>{deck.seriesName} · <span>{deckCardCount(deck)} / {DECK_SIZE} 张 · {formatYen(prices.total(deck.cards))}</span></p></div>
                  <button className="text-button text-button--danger" type="button" onClick={() => remove(deck.id)}>删除</button>
                </div>
                <div className="deck-card__links">
                  <Link href={`/decks/missing?id=${encodeURIComponent(deck.id)}`} prefetch={false}><span>缺 <strong>{lacking ? countMissing(lacking) : "-"}</strong> 张 · <strong>{formatYen(cost(lacking))}</strong></span><Icon name="forward" /></Link>
                  <Link href={`/decks/play?id=${encodeURIComponent(deck.id)}`} prefetch={false}>试玩<Icon name="forward" /></Link>
                </div>
              </article>;
            })}
          </div>
        ) : (
          <div className="placeholder"><h2>{query ? "暂无符合条件的牌组" : "暂无牌组"}</h2></div>
        )}
      </section>
      <ActionPoints />
    </>
  );
}
