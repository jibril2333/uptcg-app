import { parseReleaseDate, text } from "../upcoming/official-products.ts";

/** A card of which a deck may hold fewer than four copies. */
export type RestrictedCard = {
  /** Day in Japan from which the limit applies; empty where the official list gives none. */
  effectiveDate: string;
  limit: number;
  name: string;
  /** Card number without its set, which covers every printing. */
  number: string;
  set: string;
  workName: string;
};

/**
 * Reads the official page. A section with a date announces changes, the last
 * one lists what is in force already; both stay on the page side by side.
 */
export function parseRestrictions(html: string): RestrictedCard[] {
  const cards = new Map<string, RestrictedCard>();
  for (const [, section] of html.matchAll(/<section id="limitedCard[^"]*"[^>]*>([\s\S]*?)<\/section>/g)) {
    const effectiveDate = parseReleaseDate(text(section.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1]));
    let limit: number | null = null;
    let workName = "";
    for (const [, level, heading] of section.matchAll(/<h([345])[^>]*>([\s\S]*?)<\/h\1>/g)) {
      const title = text(heading);
      if (level === "3") {
        const copies = title.match(/制限カード\D*(\d+)\s*枚/)?.[1];
        limit = title.includes("解除") ? null : title.includes("禁止") ? 0 : copies ? Number(copies) : null;
      } else if (level === "4") {
        workName = title;
      } else {
        const [, number, name] = title.match(/^([A-Z0-9]+-\d+-\d+)\s+(.+)$/) ?? [];
        if (!number || limit === null || cards.has(number)) continue;
        const set = section.match(new RegExp(`/([A-Z0-9]+)_${number}[._]`))?.[1] ?? "";
        cards.set(number, { effectiveDate, limit, name, number, set, workName });
      }
    }
  }
  return [...cards.values()];
}

/** Copies allowed on a day, by card number; every other card follows the general limit. */
export function limitsOn(cards: RestrictedCard[], today: string) {
  return new Map(cards.filter((card) => card.effectiveDate <= today).map((card) => [card.number, card.limit]));
}
