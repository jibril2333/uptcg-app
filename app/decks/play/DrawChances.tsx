"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { UaCard } from "../../cards/CardCatalog";
import { cardColor, cardCost } from "../../cards/card-search";
import { EnergyValue } from "../../components/energy";
import { FilterToggle } from "../../components/FilterBar";
import { cardNumber, triggerName } from "../deck-rules";
import { chanceToSee, HAND_SIZE } from "./draw";

type Item = { card: UaCard; count: number };
type Row = { count: number; key: string; label: ReactNode; note?: string };

/** Energy a card needs, such as 赤0. */
const energy = (card: UaCard) => `${cardColor(card)}${cardCost(card)}`;

/** What the rows stand for: single cards, an energy cost of one color or a trigger. */
const groupings = [
  { id: "card", label: "卡牌", row: ({ card }: Item) => ({ key: cardNumber(card), label: card.name, note: cardNumber(card), order: `${cardCost(card)} ${cardNumber(card)}` }) },
  { id: "energy", label: "能量", row: ({ card }: Item) => ({ key: energy(card), label: <EnergyValue value={energy(card)} />, note: undefined, order: `${cardCost(card)} ${cardColor(card)}` }) },
  { id: "trigger", label: "触发", row: ({ card }: Item) => ({ key: triggerName(card), label: triggerName(card) || "-", note: undefined, order: triggerName(card) || "~" }) },
] as const;

/** Cards drawn after the opening hand. Narrow screens show the first columns only. */
const DRAWS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

/** Chance of at least one card of a row in the opening hand and after each draw. */
export function DrawChances({ items }: { items: Item[] }) {
  const [groupingId, setGroupingId] = useState<(typeof groupings)[number]["id"]>("card");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const total = items.reduce((sum, item) => sum + item.count, 0);

  const rows = useMemo(() => {
    const grouping = groupings.find((item) => item.id === groupingId) ?? groupings[0];
    const found = new Map<string, Row & { order: string }>();
    for (const item of items) {
      const row = grouping.row(item);
      const known = found.get(row.key);
      if (known) known.count += item.count;
      else found.set(row.key, { ...row, count: item.count });
    }
    return [...found.values()].sort((a, b) => a.order.localeCompare(b.order, "ja", { numeric: true }));
  }, [groupingId, items]);
  const chosenCount = rows.reduce((sum, row) => sum + (chosen.has(row.key) ? row.count : 0), 0);

  const toggle = (key: string) => setChosen((current) => {
    const next = new Set(current);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  const chances = (count: number) => DRAWS.map((draws) => <td key={draws}>{percent(chanceToSee(total, count, HAND_SIZE + draws))}</td>);

  return (
    <section className="draw-chances" aria-labelledby="chances-title">
      <header>
        <h2 id="chances-title">抽到概率</h2>
        <div role="group" aria-label="分组">
          {groupings.map(({ id, label }) => <FilterToggle checked={id === groupingId} key={id} onChange={() => { setGroupingId(id); setChosen(new Set()); }}>{label}</FilterToggle>)}
        </div>
      </header>
      <table>
        <thead><tr><th scope="col">{groupings.find((item) => item.id === groupingId)?.label}</th><th scope="col">张数</th>{DRAWS.map((draws) => <th key={draws} scope="col">{draws ? `抽 ${draws}` : "起手"}</th>)}</tr></thead>
        <tbody>
          <tr className="draw-chances__chosen"><th scope="row">已选</th><td>{chosenCount}</td>{chances(chosenCount)}</tr>
          {rows.map((row) => (
            <tr key={row.key} data-chosen={chosen.has(row.key) || undefined}>
              <th scope="row"><button type="button" aria-pressed={chosen.has(row.key)} onClick={() => toggle(row.key)}>{row.label}{row.note && <small>{row.note}</small>}</button></th>
              <td>{row.count}</td>
              {chances(row.count)}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
