"use client";

import type { UaCard } from "../cards/CardCatalog";
import { Icon } from "../components/Icon";
import { formatStock, formatYen } from "./shop-offers";
import { usePrices } from "./use-prices";

/** One line for each shop. The price that lists and totals count stands out. */
export function PriceTable({ card, workCode }: { card: UaCard; workCode: string }) {
  const { find, shops } = usePrices([workCode]);
  const best = find(card);
  return (
    <table className="price-table">
      <thead><tr><th scope="col">店铺</th><th scope="col">售价</th><th scope="col">收购价</th><th scope="col">库存</th><th scope="col">更新</th></tr></thead>
      <tbody>
        {shops.map((shop) => {
          const offer = shop.find(card);
          return (
            <tr key={shop.id}>
              <th scope="row">{offer?.path ? <a href={`${shop.origin}${offer.path}`} target="_blank" rel="noreferrer">{shop.name}<Icon name="external" /></a> : shop.name}</th>
              <td className={offer && offer === best ? "is-best" : undefined}>{formatYen(offer?.sell)}</td>
              <td>{formatYen(offer?.buy)}</td>
              <td>{formatStock(offer?.stock ?? "")}</td>
              <td>{shop.status}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
