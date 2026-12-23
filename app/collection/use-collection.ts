"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { loadCollection, loadWanted, storeCollectionEntry, storeWantedEntry, type CollectionEntries, type CollectionEntry } from "./collection-storage";
import { copiesToFind } from "./wanted";

export type CollectionWork = { code: string; name: string };
type Records = { owned: CollectionEntries; wanted: CollectionEntries };

/** The records with the count of one card replaced; a count of 0 removes it. */
function withCount(entries: CollectionEntries, card: UaCard, count: number, work: CollectionWork) {
  const next = { ...entries };
  const entry: CollectionEntry | null = count ? { card, count, updatedAt: new Date().toISOString(), workCode: work.code, workName: work.name } : null;
  if (entry) next[card.image] = entry;
  else delete next[card.image];
  return { entry, next };
}

const clamp = (count: number) => Math.max(0, Math.min(99, Number.isFinite(count) ? count : 0));

/** The owned and the wanted cards with one stable way to change each, shared by every page that shows them. */
export function useCollection() {
  const [records, setRecords] = useState<Records>({ owned: {}, wanted: {} });
  const [isReady, setIsReady] = useState(false);
  const [notice, setNotice] = useState("");
  /** Null until the records are read: a count changed before would start from 0 and replace the real one. */
  const latest = useRef<Records | null>(null);

  const replace = useCallback((next: Records) => {
    latest.current = next;
    setRecords(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadCollection(), loadWanted().catch(() => ({}))])
      .then(([owned, wanted]) => { if (!cancelled) replace({ owned, wanted }); })
      .finally(() => { if (!cancelled) setIsReady(true); });
    return () => { cancelled = true; };
  }, [replace]);

  const save = useCallback((next: Records, stored: Promise<unknown>) => {
    replace(next);
    setNotice("正在保存…");
    void stored.then(() => setNotice("已保存到数据库")).catch(() => setNotice("保存失败，请重试"));
  }, [replace]);

  const setCount = useCallback((card: UaCard, count: number, work: CollectionWork) => {
    if (!latest.current) return;
    const { entry, next } = withCount(latest.current.owned, card, clamp(count), work);
    save({ ...latest.current, owned: next }, storeCollectionEntry(card.image, entry, next));
  }, [save]);

  /** Copies still to find. They are kept as copies to own, so every copy bought counts by itself. */
  const setWanted = useCallback((card: UaCard, count: number, work: CollectionWork) => {
    if (!latest.current) return;
    const copies = clamp(count);
    const target = copies && clamp((latest.current.owned[card.image]?.count ?? 0) + copies);
    const { entry, next } = withCount(latest.current.wanted, card, target, work);
    save({ ...latest.current, wanted: next }, storeWantedEntry(card.image, entry));
  }, [save]);

  const { owned: entries, wanted: wantedEntries } = records;
  const wantedCount = useCallback((card: UaCard) => copiesToFind(card, wantedEntries, entries), [entries, wantedEntries]);

  return { entries, isReady, notice, setCount, setWanted, wantedCount, wantedEntries };
}
