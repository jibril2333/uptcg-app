import type { UaCard } from "../cards/CardCatalog";

export const DECK_SIZE = 50;
const COPY_LIMIT = 4;

/** The triggers of which a deck may hold four cards each, whatever cards carry them. */
export const LIMITED_TRIGGERS = ["スペシャル", "カラー", "ファイナル"];

type DeckItem = { card: UaCard; count: number };
type Limits = ReadonlyMap<string, number>;

/** A rule that covers several cards, with the copies in the deck and the copies allowed. */
export type DeckLimit = { count: number; label: string; limit: number };

/** The part of a card number that all its printings share, such as EVA-1-005. */
export function cardNumber(card: Pick<UaCard, "cardNo">) {
  return card.cardNo.slice(card.cardNo.indexOf("/") + 1).replace("★", "");
}

/** Name of the trigger, such as カラー; empty for a card without one. */
export function triggerName(card: Pick<UaCard, "trigger">) {
  return card.trigger?.match(/^\[([^\]]+)\]/)?.[1] ?? "";
}

const sum = (items: DeckItem[]) => items.reduce((total, item) => total + item.count, 0);
const copyLimit = (number: string, limits: Limits) => limits.get(number) ?? COPY_LIMIT;

export function triggerLimits(items: DeckItem[]): DeckLimit[] {
  return LIMITED_TRIGGERS.map((label) => ({
    count: sum(items.filter((item) => triggerName(item.card) === label)),
    label,
    limit: COPY_LIMIT,
  }));
}

/** Everything of which the deck holds more than allowed. */
export function exceededLimits(items: DeckItem[], limits: Limits): DeckLimit[] {
  const numbers = new Map<string, DeckItem[]>();
  for (const item of items) numbers.set(cardNumber(item.card), [...numbers.get(cardNumber(item.card)) ?? [], item]);
  return [
    ...[...numbers].map(([number, printings]) => ({
      count: sum(printings),
      label: `${number} ${printings[0].card.name}`,
      limit: copyLimit(number, limits),
    })),
    ...triggerLimits(items),
  ].filter(({ count, limit }) => count > limit);
}

/** The limit that keeps one more copy of a card out of the deck. */
export function limitReached(items: DeckItem[], card: UaCard, limits: Limits): Omit<DeckLimit, "count"> | null {
  const number = cardNumber(card);
  const limit = copyLimit(number, limits);
  if (sum(items) >= DECK_SIZE) return { label: "牌组", limit: DECK_SIZE };
  if (sum(items.filter((item) => cardNumber(item.card) === number)) >= limit) return { label: number, limit };
  const trigger = triggerLimits(items).find(({ label }) => label === triggerName(card));
  return trigger && trigger.count >= trigger.limit ? { label: trigger.label, limit: trigger.limit } : null;
}
