"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { smallCover, type SeriesItem } from "../series-data";
import { rememberCover } from "./cover-morph";
import { Icon } from "./Icon";
import { loadPinnedCodes, storePinnedCodes } from "./pinned-series-storage";

const MAX_PINNED = 10;

function SeriesTile({ item, isPinned, onToggle }: { item: SeriesItem; isPinned: boolean; onToggle: () => void }) {
  const art = useRef<HTMLSpanElement>(null);
  return (
    <article className="series-choice">
      <Link href={`/cards?series=${item.code}`} prefetch={false} aria-label={`查看 ${item.name} 卡表`} onClick={() => rememberCover(art.current, item.code)}>
        <span ref={art} className="series-choice__art"><img src={item.image ?? smallCover(`/assets/series/${item.code}.${item.ext}`)} alt="" loading="lazy" decoding="async" /></span>
        <strong>{item.name}</strong>
      </Link>
      <button className={`pin-button${isPinned ? " is-pinned" : ""}`} type="button" aria-pressed={isPinned} aria-label={isPinned ? `取消置顶 ${item.name}` : `置顶 ${item.name}`} onClick={onToggle}><Icon name="star" /></button>
    </article>
  );
}

export function PinnedSeries({ items }: { items: SeriesItem[] }) {
  const [pinnedCodes, setPinnedCodes] = useState<string[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    void loadPinnedCodes(new Set(items.map((item) => item.code)), MAX_PINNED).then((codes) => {
      if (!cancelled) setPinnedCodes(codes);
    }).finally(() => {
      if (!cancelled) setIsReady(true);
    });
    return () => { cancelled = true; };
  }, [items]);

  const pinnedItems = useMemo(
    () => pinnedCodes.map((code) => items.find((item) => item.code === code)).filter(Boolean) as SeriesItem[],
    [items, pinnedCodes],
  );

  const togglePinned = async (code: string) => {
    const exists = pinnedCodes.includes(code);
    if (!exists && pinnedCodes.length >= MAX_PINNED) {
      setNotice(`最多可以置顶 ${MAX_PINNED} 个系列。`);
      return;
    }
    const previous = pinnedCodes;
    const next = exists ? pinnedCodes.filter((item) => item !== code) : [...pinnedCodes, code];
    setPinnedCodes(next);
    setNotice("");
    try {
      await storePinnedCodes(next);
    } catch {
      setPinnedCodes(previous);
      setNotice("数据库保存失败，请重试。");
    }
  };

  return (
    <>
      <section className="series-section" id="pinned" aria-labelledby="pinned-title">
        <header><h2 id="pinned-title">我的置頂</h2><span>{pinnedCodes.length} / {MAX_PINNED}</span></header>
        {!isReady ? (
          <div className="placeholder placeholder--small" role="status"><span className="spinner" /></div>
        ) : pinnedItems.length ? (
          <div className="series-picker">
            {pinnedItems.map((item) => <SeriesTile item={item} isPinned key={item.code} onToggle={() => togglePinned(item.code)} />)}
          </div>
        ) : (
          <div className="placeholder placeholder--small"><p>暂无置顶系列</p></div>
        )}
        {notice && <p className="notice" role="status">{notice}</p>}
      </section>

      <section className="series-section" id="series" aria-labelledby="series-title">
        <header><h2 id="series-title">所有系列</h2><span>{items.length} 個</span></header>
        <div className="series-picker">
          {items.map((item) => <SeriesTile item={item} isPinned={pinnedCodes.includes(item.code)} key={item.code} onToggle={() => togglePinned(item.code)} />)}
        </div>
      </section>
    </>
  );
}
