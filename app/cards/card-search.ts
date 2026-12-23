import type { UaCard } from "./CardCatalog";

export function unique(values: Array<string | undefined>) {
  return [...new Set(values.filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "ja"));
}

/** Stands in for the color of cards that energy of every color pays for. */
export const ANY_COLOR = "全";

/** Color of an energy value such as 赤3 or 赤／青／黄／緑／紫4; empty without one. */
export function energyColor(value = "") {
  const colors = value.match(/[赤青黄緑紫]/g) ?? [];
  return colors.length > 1 ? ANY_COLOR : colors[0] ?? "";
}

export function cardColor(card: Pick<UaCard, "needEnergy">) {
  return energyColor(card.needEnergy);
}

/** Whether a card belongs under a color; cards of every color belong under each. */
export function hasColor(card: Pick<UaCard, "needEnergy">, color: string) {
  return [color, ANY_COLOR].includes(cardColor(card));
}

/** Energy a card needs, whatever its color. */
export function cardCost(card: UaCard) {
  return Number.parseInt(card.needEnergy?.match(/\d+/)?.[0] || "0", 10);
}

/** Action point cards are kept beside a deck and do not count towards its 50 cards. */
export function isActionPoint(card: UaCard) {
  return card.category === "アクションポイント";
}

const searchTexts = new WeakMap<UaCard, string>();

/** Lower-cased text of a card, built once and reused for every key press. */
export function searchText(card: UaCard) {
  let text = searchTexts.get(card);
  if (text === undefined) {
    text = [card.name, card.ruby, card.cardNo, card.effect, card.trigger].filter(Boolean).join(" ").toLocaleLowerCase("ja");
    searchTexts.set(card, text);
  }
  return text;
}
