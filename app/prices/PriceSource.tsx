import type { Prices } from "./use-prices";

/** Names the shops and the day behind the prices of a list. */
export function PriceSource({ prices }: { prices: Prices }) {
  return <span className="price-source">售价 {prices.shops.map((shop) => `${shop.name} ${shop.status}`).join(" · ")}</span>;
}
