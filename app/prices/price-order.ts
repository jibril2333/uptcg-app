/** `none` keeps the order a list already has. */
export type PriceOrder = "high" | "low" | "none";

/** Sorts by price. Cards without one come last either way; equal prices keep their order. */
export function orderByPrice<Item>(items: Item[], order: PriceOrder, priceOf: (item: Item) => number | null | undefined) {
  if (order === "none") return items;
  const direction = order === "high" ? -1 : 1;
  return items
    .map((item) => ({ item, price: priceOf(item) ?? null }))
    .sort((a, b) => a.price === null || b.price === null
      ? Number(a.price === null) - Number(b.price === null)
      : direction * (a.price - b.price))
    .map(({ item }) => item);
}
