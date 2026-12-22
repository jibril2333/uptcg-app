import type { ReactNode } from "react";
import type { UaWork } from "../cards/CardCatalog";
import { smallCover } from "../series-data";
import { GlassSurface } from "./GlassSurface";
import { Icon } from "./Icon";

/** Cover art runs edge to edge, beneath the sidebar and the controls. */
export function SeriesHero({ children, onBack, work }: { children?: ReactNode; onBack: () => void; work: UaWork }) {
  return (
    <header className="series-hero" data-series-code={work.code}>
      <div className="series-hero__art" aria-hidden="true">
        <img src={smallCover(work.image)} alt="" />
        <img src={work.image} alt="" />
      </div>
      <GlassSurface><button className="round-button round-button--large series-hero__back" type="button" aria-label="返回所有作品" onClick={onBack}><Icon name="back" /></button></GlassSurface>
      <div className="series-hero__title">
        <h1>{work.name}</h1>
        <p>{work.originalName}</p>
        {children && <div className="stat-line">{children}</div>}
      </div>
    </header>
  );
}

export function SeriesPicker({ describe, onSelect, verb, works }: {
  describe: (work: UaWork) => ReactNode;
  onSelect: (work: UaWork) => void;
  verb: string;
  works: UaWork[];
}) {
  return (
    <div className="series-picker">
      {works.map((work) => (
        <button className="series-choice" key={work.code} type="button" onClick={() => onSelect(work)} aria-label={`查看${work.name}${verb}`}>
          <span className="series-choice__art"><img src={smallCover(work.image)} alt="" loading="lazy" /></span>
          <strong>{work.name}</strong>
          <small>{describe(work)}</small>
        </button>
      ))}
    </div>
  );
}
