import { ENERGY_HUES, palette, type Palette } from "./palette.ts";

/** Hue of each work, taken from its cover. App presentation colors, not official ones. */
const WORK_HUES: Record<string, number> = {
  AND: 240, AOT: 120, ARK: 220, BCV: 90, BLC: 65, BLK: 258, BTR: 350, CGD: 275, CGH: 325, CSM: 27,
  DGM: 245, DST: 140, EVA: 300, FMA: 110, GIM: 50, GMR: 175, GNT: 215, HIQ: 62, HTR: 145, ICG: 140,
  IMC: 285, IMS: 230, IYS: 95, JBA: 320, JJK: 290, KGD: 75, KGR: 20, KIN: 35, KJ8: 190, KJN: 295,
  KMR: 30, KMY: 160, MCR: 165, MGS: 80, MHA: 155, MKR: 205, MMM: 0, MOE: 15, MSS: 345, MST: 70,
  NGR: 345, NIK: 35, OPM: 25, REZ: 297, RLY: 5, RNK: 50, SAO: 225, SBS: 275, SHS: 230, SHY: 17,
  SLG: 262, SMD: 92, SNF: 257, STG: 75, SYN: 270, TKG: 325, TKN: 30, TLR: 355, TOA: 205, TRK: 27,
  TSK: 235, TTG: 40, UNI: 27, UPD: 27, WBK: 162, YYH: 340,
};

function workHue(workCode: string) {
  const code = /^[a-z0-9-]{1,16}$/i.test(workCode) ? workCode.toUpperCase() : "";
  if (!code) return undefined;
  if (Object.hasOwn(WORK_HUES, code)) return WORK_HUES[code];
  return [...code].reduce((value, letter) => (value * 31 + letter.charCodeAt(0)) % 360, 0);
}

/** Colors of an open work. In a deck the color of its cards takes precedence. */
export function workTheme(workCode = "", cardColor = ""): Palette | undefined {
  const hue = workHue(workCode);
  if (hue === undefined) return undefined;
  return palette(Object.hasOwn(ENERGY_HUES, cardColor) ? ENERGY_HUES[cardColor] : hue);
}

/** Colors of a work wherever it is listed. */
export function workPalette(workCode: string) {
  return palette(workHue(workCode) ?? 0);
}
