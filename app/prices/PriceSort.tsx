import type { PriceOrder } from "./price-order";

/** Order of a list with prices. It is no filter, so clearing the filters leaves it alone. */
export function PriceSort({ onChange, value }: { onChange: (value: PriceOrder) => void; value: PriceOrder }) {
  return (
    <select className={`filter-select${value === "none" ? "" : " is-active"}`} aria-label="排序" value={value} onChange={(event) => onChange(event.target.value as PriceOrder)}>
      <option value="none">默认排序</option>
      <option value="high">售价从高到低</option>
      <option value="low">售价从低到高</option>
    </select>
  );
}
