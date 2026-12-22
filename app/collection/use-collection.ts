"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { loadCollection, storeCollectionEntry, type CollectionEntries, type CollectionEntry } from "./collection-storage";

export type CollectionWork = { code: string; name: string };

/** The owned cards and one stable way to change a count, shared by every page that shows them. */
export function useCollection() {
  const [entries, setEntries] = useState<CollectionEntries>({});
  const [isReady, setIsReady] = useState(false);
  const [notice, setNotice] = useState("");
  /** Null until the records are read: a count changed before would start from 0 and replace the real one. */
  const latest = useRef<CollectionEntries | null>(null);

  const replace = useCallback((next: CollectionEntries) => {
    latest.current = next;
    setEntries(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadCollection().then((value) => { if (!cancelled) replace(value); }).finally(() => { if (!cancelled) setIsReady(true); });
    return () => { cancelled = true; };
  }, [replace]);

  const setCount = useCallback((card: UaCard, count: number, work: CollectionWork) => {
    if (!latest.current) return;
    const nextCount = Math.max(0, Math.min(99, Number.isFinite(count) ? count : 0));
    const next = { ...latest.current };
    let entry: CollectionEntry | null = null;
    if (!nextCount) {
      delete next[card.image];
    } else {
      entry = { card, count: nextCount, updatedAt: new Date().toISOString(), workCode: work.code, workName: work.name };
      next[card.image] = entry;
    }
    replace(next);
    setNotice("正在保存…");
    void storeCollectionEntry(card.image, entry, next)
      .then(() => setNotice("已保存到数据库"))
      .catch(() => setNotice("保存失败，请重试"));
  }, [replace]);

  return { entries, isReady, notice, setCount };
}
