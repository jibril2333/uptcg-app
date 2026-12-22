"use client";

import { useId, useState, type ReactNode } from "react";
import { GlassSurface } from "./GlassSurface";
import { Icon } from "./Icon";

/** Floating search field. Narrow screens fold the other filters away. */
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
    <GlassSurface><div className="filter-bar" data-open={isOpen || undefined}>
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
    </div></GlassSurface>
  );
}

export function FilterSelect({ allLabel, label, onChange, options, value }: {
  allLabel: string;
  label: string;
  onChange: (value: string) => void;
  options: string[];
  value: string;
}) {
  return (
    <select className={`filter-select${value === "all" ? "" : " is-active"}`} aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="all">{allLabel}</option>
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );
}

export function FilterToggle({ checked, children, onChange }: { checked: boolean; children: ReactNode; onChange: (checked: boolean) => void }) {
  return (
    <button className={`filter-toggle${checked ? " is-active" : ""}`} type="button" aria-pressed={checked} onClick={() => onChange(!checked)}>{children}</button>
  );
}
