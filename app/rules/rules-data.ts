import type { RestrictedCard } from "./restrictions";

/** The official list as of 2026-12-23, used until the official site has answered. */
export const restrictedCards: RestrictedCard[] = [
  { effectiveDate: "2026-10-01", limit: 1, name: "黒色彗星", number: "IMS-3-040", set: "PC01BT", workName: "アイドルマスター シャイニーカラーズ" },
  { effectiveDate: "2026-10-01", limit: 1, name: "ロキシー", number: "MST-1-051", set: "UA54BT", workName: "無職転生 ～異世界行ったら本気だす～" },
  { effectiveDate: "2026-10-01", limit: 2, name: "エヴァンゲリオン零号機", number: "EVA-1-105", set: "UA44ST", workName: "ヱヴァンゲリヲン新劇場版" },
  { effectiveDate: "2026-04-01", limit: 1, name: "ナナリー・ランペルージ", number: "CGH-1-083", set: "UA01BT", workName: "コードギアス 反逆のルルーシュ" },
  { effectiveDate: "2026-04-01", limit: 1, name: "ファウルバウト", number: "CGD-1-070", set: "UA34BT", workName: "コードギアス 奪還のロゼ" },
  { effectiveDate: "2026-04-01", limit: 1, name: "綾波 レイ", number: "EVA-1-004", set: "UA44BT", workName: "ヱヴァンゲリヲン新劇場版" },
  { effectiveDate: "2026-04-01", limit: 1, name: "式波・アスカ・ラングレー", number: "EVA-1-051", set: "UA44BT", workName: "ヱヴァンゲリヲン新劇場版" },
  { effectiveDate: "2026-04-01", limit: 1, name: "ガイウスの槍", number: "EVA-1-063", set: "UA44BT", workName: "ヱヴァンゲリヲン新劇場版" },
  { effectiveDate: "2026-04-01", limit: 2, name: "エヴァンゲリオン改2号機", number: "EVA-1-041", set: "UA44BT", workName: "ヱヴァンゲリヲン新劇場版" },
];

export const liftedRestrictions = [
  {
    cardNo: "SAO-2-029",
    effectiveDate: "2026-04-01",
    name: "ユナ",
    seriesName: "刀劍神域",
  },
];
