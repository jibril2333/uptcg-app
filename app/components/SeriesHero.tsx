import type { ReactNode } from "react";
import type { UaWork } from "../cards/CardCatalog";
import { smallCover } from "../series-data";
import { Icon } from "./Icon";
import { workPalette } from "./work-theme";

/** Cover of the open work beside its name, on a band in the color of the work. */
export function SeriesHero({ children, onBack, work }: { children?: ReactNode; onBack: () => void; work: UaWork }) {
  return (
    <header className="work-header" data-series-code={work.code}>
      <img className="work-header__cover" src={work.image} alt="" />
      <button className="round-button work-header__back" type="button" aria-label="返回所有作品" onClick={onBack}><Icon name="back" /></button>
      <div className="work-header__title">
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
        <button className="series-choice" style={workPalette(work.code)} key={work.code} type="button" onClick={() => onSelect(work)} aria-label={`查看${work.name}${verb}`}>
          <span className="series-choice__art"><img src={smallCover(work.image)} alt="" loading="lazy" decoding="async" /></span>
          <strong>{work.name}</strong>
          <small>{describe(work)}</small>
        </button>
      ))}
    </div>
  );
}
