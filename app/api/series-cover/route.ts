import { officialImageResponse } from "@/app/official-site";

const WEEK = 604_800;

/** Main visuals of the product pages, in the language of the bundled covers first. */
function candidates(code: string) {
  const product = `${code.toLowerCase()}-1/img_mv.jpg`;
  return ["boosters", "decks"].flatMap((kind) => ["tc", "jp"].map((site) => `/${site}/images/products/${kind}/${product}`));
}

/** Cover of a work that is not bundled. */
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code")?.toUpperCase() ?? "";
  if (!/^[A-Z0-9]{1,16}$/.test(code)) return Response.json({ error: "invalid_code" }, { status: 400 });
  return officialImageResponse(candidates(code), WEEK);
}
