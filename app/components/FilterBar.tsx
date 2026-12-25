"use client";

import { useId, useState, type ReactNode } from "react";
import type { UaDataset } from "../cards/CardCatalog";
import { Icon } from "./Icon";

/** Search field with filters beside it. Narrow screens fold the filters away. */
export function FilterBar({ children, isFiltered, onReset, placeholder, query, setQuery }: {
  children: ReactNode;
  isFiltered: boolean;
  onReset: () => void;
  placeholder: string;
  query: string;
  setQuery: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const options = useId();
  return (
    <div className="filter-bar" data-open={isOpen || undefined}>
      <label className="search-field">
        <Icon name="search" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} aria-label="搜索卡牌" />
      </label>
      <button className={`filter-bar__toggle${isFiltered ? " is-active" : ""}`} type="button" aria-label="筛选" aria-expanded={isOpen} aria-controls={options} onClick={() => setIsOpen((value) => !value)}>
        <Icon name="filter" />
      </button>
      <div className="filter-bar__options" id={options}>
        {children}
        {isFiltered && <button className="text-button" type="button" onClick={onReset}>清除</button>}
      </div>
    </div>
  );
}

/**
 * Products of a work, like the dividers of a storage box. All of them come first,
 * under an empty key; the active product pressed again returns there.
 */
export function ProductTabs({ activeKey = "", cardCount, datasets, onSelect }: {
  activeKey?: string;
  /** Cards of all products together. */
  cardCount: number;
  datasets: UaDataset[];
  onSelect: (productKey: string) => void;
}) {
  if (datasets.length < 2) return null;
  return (
    <div className="product-tabs" role="tablist" aria-label="卡牌产品">
      <button type="button" role="tab" aria-selected={!activeKey} onClick={() => { if (activeKey) onSelect(""); }}>全部<small>{cardCount}</small></button>
      {datasets.map((dataset) => {
        const isActive = dataset.productKey === activeKey;
        return (
          <button
            key={dataset.productKey}
            title={dataset.productName}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(isActive ? "" : dataset.productKey)}
          >{dataset.setCode}<small>{dataset.cardCount}</small></button>
        );
      })}
    </div>
  );
}

/** One choice of several. An empty value is all of them. */
export function FilterSelect({ label, nameOf = (value) => value, onChange, options, value }: {
  label: string;
  nameOf?: (value: string) => string;
  onChange: (value: string) => void;
  options: string[];
  value: string;
}) {
  return (
    <select className={`filter-select${value ? " is-active" : ""}`} aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">全部{label}</option>
      {options.map((option) => <option key={option} value={option}>{nameOf(option)}</option>)}
    </select>
  );
}

export function FilterToggle({ checked, children, onChange }: { checked: boolean; children: ReactNode; onChange: (checked: boolean) => void }) {
  return (
    <button className={`filter-toggle${checked ? " is-active" : ""}`} type="button" aria-pressed={checked} onClick={() => onChange(!checked)}>{children}</button>
  );
}
