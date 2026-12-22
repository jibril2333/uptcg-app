import { tokyoDate, upcomingProducts } from "@/app/upcoming/official-products";
import { loadOfficialProducts } from "@/app/upcoming/product-source";

export async function GET() {
  const headers = { "cache-control": "no-store" };
  try {
    return Response.json({ products: upcomingProducts(await loadOfficialProducts(), tokyoDate()) }, { headers });
  } catch {
    return Response.json({ error: "official_site_unavailable" }, { headers, status: 502 });
  }
}
