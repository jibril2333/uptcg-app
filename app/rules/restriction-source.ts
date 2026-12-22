import { requestOfficial } from "../official-site";
import { parseRestrictions, type RestrictedCard } from "./restrictions";
import { restrictedCards } from "./rules-data";

const FRESH_FOR = 6 * 3_600_000;
const RETRY_AFTER = 10 * 60_000;

let known = restrictedCards;
let nextRead = 0;
let pending: Promise<void> | null = null;

async function read() {
  const response = await requestOfficial("/jp/rules/limited.php", "text/html", 5_000);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const cards = parseRestrictions(await response.text());
  if (!cards.length) throw new Error("empty_restriction_list");
  // The list in force carries no dates; those already known are kept.
  const dates = new Map([...restrictedCards, ...known].map((card) => [card.number, card.effectiveDate]));
  known = cards.map((card) => ({ ...card, effectiveDate: card.effectiveDate || dates.get(card.number) || "" }));
}

/** The official limits, kept in memory only. Later reads run in the background. */
export async function loadRestrictions(): Promise<RestrictedCard[]> {
  if (Date.now() >= nextRead) {
    const isFirst = !nextRead;
    pending ??= read()
      .then(() => { nextRead = Date.now() + FRESH_FOR; }, () => { nextRead = Date.now() + RETRY_AFTER; })
      .finally(() => { pending = null; });
    if (isFirst) await pending;
  }
  return known;
}
