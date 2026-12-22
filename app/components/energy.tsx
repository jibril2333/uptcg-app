import { ENERGY_HUES, palette } from "./palette";

/** The five card colors, in the order of the official card list. */
export const ENERGIES = [
  { code: "赤", label: "红色" },
  { code: "青", label: "蓝色" },
  { code: "黄", label: "黄色" },
  { code: "緑", label: "绿色" },
  { code: "紫", label: "紫色" },
];

export function energyLabel(code: string) {
  return ENERGIES.find((energy) => energy.code === code)?.label ?? code;
}

export function EnergyToken({ code }: { code: string }) {
  return code ? <i className="energy" data-energy={code} aria-hidden="true">{code}</i> : null;
}

export function energyPalette(code: string) {
  return Object.hasOwn(ENERGY_HUES, code) ? palette(ENERGY_HUES[code]) : undefined;
}

/** Hue by rarity; common cards stay grey. */
const RARITY_HUES: Record<string, number> = { U: 152, R: 258, SR: 75, AP: 200 };

/** Rarity as a colored label. Parallel cards carry stars after the letters. */
export function Rarity({ value }: { value: string }) {
  const base = value.replace(/★/g, "");
  return <b className="rarity" style={base === "C" ? undefined : palette(RARITY_HUES[base] ?? 355)}>{value}</b>;
}

/** An energy value such as 赤3, with its color shown as a token. */
export function EnergyValue({ value }: { value?: string }) {
  const code = value?.match(/^[赤青黄緑紫]/)?.[0];
  if (!value || !code) return value || "-";
  return <span className="energy-value"><EnergyToken code={code} /><span className="sr-only">{code}</span>{value.slice(1)}</span>;
}

/** One color at a time; pressing the chosen one again clears it when that is allowed. */
export function EnergyChoice({ available, canClear, label = "颜色", onChange, value }: {
  available: string[];
  canClear?: boolean;
  label?: string;
  onChange: (code: string) => void;
  value: string;
}) {
  return (
    <div className="energy-choice" role="group" aria-label={label}>
      {ENERGIES.filter((energy) => !canClear || available.includes(energy.code)).map((energy) => {
        const isChosen = energy.code === value;
        return (
          <button
            key={energy.code}
            type="button"
            aria-pressed={isChosen}
            aria-label={energy.label}
            title={energy.label}
            disabled={!available.includes(energy.code)}
            onClick={() => onChange(isChosen && canClear ? "" : energy.code)}
          ><EnergyToken code={energy.code} /></button>
        );
      })}
    </div>
  );
}
