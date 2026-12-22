import { officialImageResponse } from "@/app/official-site";
import { isProductPath } from "@/app/upcoming/official-products";

const DAY = 86_400;

/** Main visual of a product that is not out yet. It may still change, so it is kept for a day only. */
export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("path") ?? "";
  if (!isProductPath(path)) return Response.json({ error: "invalid_path" }, { status: 400 });
  return officialImageResponse([
    `/tc/images/products/${path}/img_mv.jpg`,
    `/jp/images/products/${path}/img_mv.jpg`,
    `/jp/images/products/${path}/img_thumbnail.png`,
  ], DAY);
}
