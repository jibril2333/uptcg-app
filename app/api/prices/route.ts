import { loadShopPrices } from "@/app/prices/price-source";

export async function GET(request: Request) {
  const headers = { "cache-control": "no-store" };
  const work = new URL(request.url).searchParams.get("series")?.toUpperCase() ?? "";
  if (!/^[A-Z][A-Z0-9]{1,5}$/.test(work)) return Response.json({ error: "invalid_series" }, { headers, status: 400 });
  try {
    return Response.json(await loadShopPrices(work), { headers });
  } catch {
    return Response.json({ error: "shop_unavailable" }, { headers, status: 502 });
  }
}
