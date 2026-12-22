import { loadShopPrices } from "@/app/prices/price-source";
import { shops } from "@/app/prices/shop-offers";

export async function GET(request: Request) {
  const headers = { "cache-control": "no-store" };
  const query = new URL(request.url).searchParams;
  const work = query.get("series")?.toUpperCase() ?? "";
  if (!/^[A-Z][A-Z0-9]{1,5}$/.test(work)) return Response.json({ error: "invalid_series" }, { headers, status: 400 });
  // Pages opened before there was a second shop ask without naming one.
  const shop = shops.find(({ id }) => id === (query.get("shop") ?? "yuyutei"));
  if (!shop) return Response.json({ error: "invalid_shop" }, { headers, status: 400 });
  try {
    return Response.json(await loadShopPrices(shop.id, work), { headers });
  } catch {
    return Response.json({ error: "shop_unavailable" }, { headers, status: 502 });
  }
}
