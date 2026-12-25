import type { ReactNode } from "react";
import { filterOptions, type CardFilter } from "../cards/card-filter";
import { EnergyChoice } from "./energy";
import { FilterBar, FilterSelect, FilterToggle } from "./FilterBar";

const LABELS = { category: "类型", energy: "能量", rarity: "稀有度", trigger: "触发" };
type Field = keyof typeof LABELS;

/** Search and filters for a list of cards. */
export function CardFilterBar({ children, colors, fields = ["rarity", "category", "energy", "trigger"], filter, isFiltered, onChange, onReset, options }: {
  /** Further choices of the page. */
  children?: ReactNode;
  /** Colors to choose from, if not those of the cards. */
  colors?: string[];
  fields?: Field[];
  filter: CardFilter;
  isFiltered: boolean;
  onChange: (change: Partial<CardFilter>) => void;
  onReset: () => void;
  options: ReturnType<typeof filterOptions>;
}) {
  return (
    <FilterBar query={filter.query} setQuery={(query) => onChange({ query })} placeholder="卡名、编号或效果" isFiltered={isFiltered} onReset={onReset}>
      <EnergyChoice canClear available={colors ?? options.color} value={filter.color} onChange={(color) => onChange({ color })} />
      {fields.map((field) => (
        <FilterSelect
          key={field}
          label={LABELS[field]}
          nameOf={field === "energy" ? (value) => `能量 ${value}` : undefined}
          options={options[field]}
          value={filter[field]}
          onChange={(value) => onChange({ [field]: value })}
        />
      ))}
      <FilterToggle checked={filter.parallelOnly} onChange={(parallelOnly) => onChange({ parallelOnly })}>平行卡</FilterToggle>
      {children}
    </FilterBar>
  );
}
