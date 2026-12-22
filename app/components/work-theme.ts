const CARD_HUES: Record<string, number> = { 赤: 5, 青: 210, 黄: 44, 緑: 143, 紫: 272 };
/** The main hue of each cover, so controls match the artwork around them. */
const WORK_HUES: Record<string, number> = {
  AND: 327, AOT: 28, ARK: 199, BCV: 357, BLC: 34, BLK: 216, BTR: 3, CGD: 246, CGH: 357, CSM: 0,
  DST: 21, EVA: 272, FMA: 54, GIM: 7, GMR: 3, GNT: 203, HIQ: 33, HTR: 357, IMS: 2, IYS: 359,
  JJK: 0, KGD: 0, KGR: 5, KIN: 16, KJ8: 175, KJN: 262, KMR: 357, KMY: 358, MCR: 226, MGS: 36,
  MHA: 175, MMM: 344, MSS: 348, MST: 36, NGR: 31, NIK: 9, OPM: 353, REZ: 257, RLY: 350, RNK: 35,
  SAO: 216, SHY: 12, SLG: 220, SMD: 44, SNF: 211, SYN: 226, TKG: 342, TKN: 6, TLR: 338, TOA: 220,
  TRK: 7, TSK: 204, WBK: 164, YYH: 324,
  DGM: 208, ICG: 344, IMC: 262, JBA: 276, MOE: 354, STG: 222, TTG: 16, UPD: 6,
};

/** App presentation colors, not official franchise brand colors. */
export function workTheme(workCode = "", cardColor = "") {
  const code = /^[a-z0-9-]{1,16}$/i.test(workCode) ? workCode.toUpperCase() : "";
  const hash = [...code].reduce((value, letter) => (value * 31 + letter.charCodeAt(0)) % 360, 0);
  const cardHue = Object.hasOwn(CARD_HUES, cardColor) ? CARD_HUES[cardColor] : undefined;
  const workHue = Object.hasOwn(WORK_HUES, code) ? WORK_HUES[code] : undefined;
  const hue = code ? cardHue ?? workHue ?? hash : 210;
  return {
    "--work-accent": `hsl(${hue} 55% 27%)`,
    "--work-fill": `hsl(${hue} 65% 82%)`,
    "--work-accent-ink": "#102030",
    "--work-light": `hsl(${hue} 62% 88%)`,
    "--work-ambient": `hsl(${hue} 85% 74%)`,
    "--work-ambient-secondary": `hsl(${(hue + 62) % 360} 80% 80%)`,
    "--work-ambient-tertiary": `hsl(${(hue + 310) % 360} 82% 82%)`,
  };
}
