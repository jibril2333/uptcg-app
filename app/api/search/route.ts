import { searchCards } from "@/app/cards/search";

const PAGE = 96;

/** Works and cards that hold every word, the cards a page at a time. */
export async function GET(request: Request) {
  const headers = { "cache-control": "no-store" };
  const query = new URL(request.url).searchParams;
  const words = query.get("q")?.trim() ?? "";
  if (!words || words.length > 100) return Response.json({ error: "invalid_query" }, { headers, status: 400 });
  const offset = Math.max(0, Number.parseInt(query.get("offset") ?? "", 10) || 0);
  const { cards, works } = await searchCards(words);
  return Response.json({ cards: cards.slice(offset, offset + PAGE), total: cards.length, works }, { headers });
}
