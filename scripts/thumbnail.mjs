/** About twice the width at which lists show these images. */
export const THUMBNAIL_WIDTHS = { "/api/card-image": 400, "/api/product-cover": 1000, "/api/series-cover": 720 };

const sharp = await import("sharp").then((module) => module.default, () => null);

/**
 * Turns an image response into a small WebP. The image is converted in
 * memory and passed on; nothing is kept. Whatever cannot be converted is
 * returned unchanged, so a list never loses an image to this step.
 */
export async function smallImage(response, width) {
  if (!sharp || !response.ok || !response.headers.get("content-type")?.startsWith("image/")) return response;
  const original = Buffer.from(await response.arrayBuffer());
  const headers = new Headers(response.headers);
  try {
    const small = await sharp(original).resize({ width, withoutEnlargement: true }).webp({ effort: 2, quality: 80 }).toBuffer();
    headers.set("content-type", "image/webp");
    headers.set("content-length", String(small.length));
    return new Response(small, { headers });
  } catch {
    headers.set("content-length", String(original.length));
    return new Response(original, { headers });
  }
}
