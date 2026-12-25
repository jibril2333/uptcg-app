"use client";

import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import type { UaCard } from "../../cards/CardCatalog";
import { CardGrid } from "../../cards/CardGrid";
import { isActionPoint } from "../../cards/card-search";
import { CollectionCard, type CountChange } from "../../collection/CollectionCard";
import { useCollection, type CollectionWork } from "../../collection/use-collection";
import { CardDetail } from "../../components/CardDetail";
import { FilterBar, FilterSelect, FilterToggle } from "../../components/FilterBar";
import { Icon } from "../../components/Icon";

type Item = { card: UaCard; workCode: string };

/** All action point cards. They fit every deck, so works only serve as a filter. */
export function ActionPointPicker({ works }: { works: CollectionWork[] }) {
  const { entries, isReady, notice, setCount, setWanted, wantedCount } = useCollection();
  const [items, setItems] = useState<Item[]>([]);
  const [state, setState] = useState<"failed" | "loading" | "ready">("loading");
  const [query, setQuery] = useState("");
  const [workName, setWorkName] = useState("");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [selected, setSelected] = useState<UaCard | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/action-points").then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { items: loaded } = await response.json() as { items: Item[] };
      if (cancelled) return;
      // Works in the order of the card list, which starts with the latest.
      const order = new Map(works.map((work, index) => [work.code, index]));
      const position = (item: Item) => order.get(item.workCode) ?? works.length;
      setItems([...loaded].sort((a, b) => position(a) - position(b) || a.card.imageFileName.localeCompare(b.card.imageFileName)));
      setState("ready");
    }).catch(() => { if (!cancelled) setState("failed"); });
    return () => { cancelled = true; };
  }, [works]);

  const workOf = useMemo(() => {
    const byCode = new Map(works.map((work) => [work.code, work]));
    return new Map(items.map((item) => [item.card.image, byCode.get(item.workCode) ?? { code: item.workCode, name: item.workCode }]));
  }, [items, works]);
  const workOptions = useMemo(() => [...new Set([...workOf.values()].map((work) => work.name))], [workOf]);
  const needle = useDeferredValue(query).trim().toLocaleLowerCase("ja");
  const ownedEntries = ownedOnly ? entries : null;
  const cards = useMemo(() => items.map((item) => item.card).filter((card) => {
    const work = workOf.get(card.image);
    return (!workName || work?.name === workName)
      && (!needle || [work?.name, card.name, card.cardNo].join(" ").toLocaleLowerCase("ja").includes(needle))
      && (!ownedEntries || (ownedEntries[card.image]?.count || 0) > 0);
  }), [items, needle, ownedEntries, workName, workOf]);
  const owned = useMemo(() => Object.values(entries).filter((entry) => entry.count > 0 && isActionPoint(entry.card)), [entries]);

  // Cards keep one handler, so changing a count renders only that card.
  const change = useCallback<CountChange>((card, count) => {
    const work = workOf.get(card.image);
    if (work) setCount(card, count, work);
  }, [setCount, workOf]);
  const changeWanted = useCallback<CountChange>((card, count) => {
    const work = workOf.get(card.image);
    if (work) setWanted(card, count, work);
  }, [setWanted, workOf]);
  const closeDetail = useCallback(() => setSelected(null), []);
  const reset = () => { setQuery(""); setWorkName(""); setOwnedOnly(false); };

  return (
    <>
      <header className="page-header">
        <h1>添加 AP</h1>
        <p className="stat-line">
          <span>已拥有 <strong>{isReady ? owned.length : "-"}</strong> 种</span>
          <span><strong>{isReady ? owned.reduce((total, entry) => total + entry.count, 0) : "-"}</strong> 张</span>
        </p>
        <div className="page-header__actions"><Link className="button" href="/decks"><Icon name="back" />我的牌組</Link></div>
      </header>
      <div className="toolbar">
        <FilterBar query={query} setQuery={setQuery} placeholder="作品或编号" isFiltered={Boolean(query) || Boolean(workName) || ownedOnly} onReset={reset}>
          <FilterSelect label="作品" options={workOptions} value={workName} onChange={setWorkName} />
          <FilterToggle checked={ownedOnly} onChange={setOwnedOnly}>已拥有</FilterToggle>
        </FilterBar>
      </div>
      <section className="card-area" aria-label="AP 卡目录">
        {state === "loading" || (state === "ready" && !isReady) ? (
          <div className="placeholder" role="status"><span className="spinner" /><p>正在读取卡牌资料</p></div>
        ) : state === "failed" ? (
          <div className="placeholder"><h2>卡牌资料读取失败</h2></div>
        ) : (
          <>
            <p className="result-line"><strong>{cards.length}</strong> / {items.length} 张{notice && <span role="status">{notice}</span>}</p>
            {cards.length ? (
              <CardGrid cards={cards} listKey={[needle, workName, ownedOnly].join("|")}>
                {(card) => <CollectionCard card={card} count={entries[card.image]?.count || 0} key={card.image} onCount={change} onSelect={setSelected} onWanted={changeWanted} title={workOf.get(card.image)?.name} wanted={wantedCount(card)} />}
              </CardGrid>
            ) : (
              <div className="placeholder"><h2>暂无符合条件的卡牌</h2></div>
            )}
          </>
        )}
      </section>
      {selected && <CardDetail card={selected} cards={cards} onClose={closeDetail} onOwned={(count) => change(selected, count)} onSelect={setSelected} onWanted={(count) => changeWanted(selected, count)} owned={entries[selected.image]?.count ?? 0} wanted={wantedCount(selected)} workCode={workOf.get(selected.image)?.code ?? ""} />}
    </>
  );
}
