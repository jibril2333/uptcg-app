import type { UaCard } from "../cards/CardCatalog";
import type { CollectionEntries, CollectionEntry } from "./collection-storage";

/** Copies of a printing that are wanted and not yet owned. */
export function copiesToFind(card: Pick<UaCard, "image">, wanted: CollectionEntries, owned: CollectionEntries) {
  return Math.max(0, (wanted[card.image]?.count ?? 0) - (owned[card.image]?.count ?? 0));
}

/** The wanted printings with the copies still to find, by work and number. */
export function wantedCards(wanted: CollectionEntries, owned: CollectionEntries): CollectionEntry[] {
  return Object.values(wanted)
    .map((entry) => ({ ...entry, count: copiesToFind(entry.card, wanted, owned) }))
    .filter((entry) => entry.count)
    .sort((a, b) => a.workCode.localeCompare(b.workCode) || a.card.image.localeCompare(b.card.image));
}
