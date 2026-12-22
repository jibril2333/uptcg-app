import type { UaCard } from "./CardCatalog";

export function unique(values: Array<string | undefined>) {
  return [...new Set(values.filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "ja"));
}

export function cardColor(card: UaCard) {
  return card.needEnergy?.match(/^[赤青黄緑紫]/)?.[0] ?? "";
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
