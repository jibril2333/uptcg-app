import type { Prices } from "./use-prices";

/** Names the shop and the day behind the prices of a list. */
export function PriceSource({ prices }: { prices: Prices }) {
  return (
    <span className="price-source">
      遊々亭售价 {prices.state === "ready" ? prices.updatedOn : prices.state === "failed" ? "读取失败" : "读取中"}
    </span>
  );
}
