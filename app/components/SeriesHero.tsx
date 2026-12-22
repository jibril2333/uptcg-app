"use client";

import { useRef, type ReactNode } from "react";
import type { UaWork } from "../cards/CardCatalog";
import { smallCover } from "../series-data";
import { useCoverMorph } from "./cover-morph";
import { GlassSurface } from "./GlassSurface";
import { Icon } from "./Icon";
import { SoftScene } from "./SoftScene";

/** Cover art runs edge to edge, beneath the sidebar and the controls. */
export function SeriesHero({ children, onBack, work }: { children?: ReactNode; onBack: (cover: Element | null) => void; work: UaWork }) {
  const art = useRef<HTMLDivElement>(null);
  useCoverMorph(art, work.code, "page");
  return (
    <header className="series-hero" data-series-code={work.code}>
      <div ref={art} className="series-hero__art" data-scene-fade="0.4 1" aria-hidden="true">
        <SoftScene src={smallCover(work.image)} />
        <img src={work.image} alt="" />
      </div>
      <GlassSurface><button className="round-button round-button--large series-hero__back" type="button" aria-label="返回所有作品" onClick={() => onBack(art.current)}><Icon name="back" /></button></GlassSurface>
      <div className="series-hero__title">
        <h1>{work.name}</h1>
        <p>{work.originalName}</p>
        {children && <div className="stat-line">{children}</div>}
      </div>
    </header>
  );
}

function SeriesTile({ describe, onSelect, verb, work }: {
  describe: ReactNode;
  onSelect: (work: UaWork, tile: Element | null) => void;
  verb: string;
  work: UaWork;
}) {
  const art = useRef<HTMLSpanElement>(null);
  useCoverMorph(art, work.code);
  return (
    <button className="series-choice" type="button" onClick={() => onSelect(work, art.current)} aria-label={`查看${work.name}${verb}`}>
      <span ref={art} className="series-choice__art"><img src={smallCover(work.image)} alt="" loading="lazy" decoding="async" /></span>
      <strong>{work.name}</strong>
      <small>{describe}</small>
    </button>
  );
}

export function SeriesPicker({ describe, onSelect, verb, works }: {
  describe: (work: UaWork) => ReactNode;
  onSelect: (work: UaWork, tile: Element | null) => void;
  verb: string;
  works: UaWork[];
}) {
  return (
    <div className="series-picker">
      {works.map((work) => <SeriesTile key={work.code} describe={describe(work)} onSelect={onSelect} verb={verb} work={work} />)}
    </div>
  );
}
