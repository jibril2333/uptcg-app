import { loadRestrictions } from "@/app/rules/restriction-source";

export async function GET() {
  return Response.json({ cards: await loadRestrictions() }, { headers: { "cache-control": "no-store" } });
}
