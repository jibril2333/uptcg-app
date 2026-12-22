import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { cardImageUrl, cardThumbnailUrl } from "../app/card-image.ts";
import { THUMBNAIL_WIDTHS, smallImage } from "../scripts/thumbnail.mjs";

const width = THUMBNAIL_WIDTHS["/api/card-image"];

const card = { image: "/cards/a.png", imageOfficialUrl: "https://www.unionarena-tcg.com/jp/images/cardlist/card/A.png" };

test("lists ask for the small version, details for the original", () => {
  assert.equal(cardThumbnailUrl(card), `${cardImageUrl(card)}&size=small`);
  assert.equal(cardThumbnailUrl({ image: "/cards/a.png" }), "/cards/a.png");
});

test("a card image becomes a small WebP and keeps its cache lifetime", async () => {
  const original = await sharp({ create: { width: 600, height: 838, channels: 4, background: "#cf332b" } }).png().toBuffer();
  const small = await smallImage(new Response(original, { headers: { "cache-control": "public, max-age=60", "content-type": "image/png" } }), width);
  const body = Buffer.from(await small.arrayBuffer());
  const info = await sharp(body).metadata();
  assert.deepEqual([info.format, info.width, info.height], ["webp", 400, 559]);
  assert.equal(small.headers.get("content-type"), "image/webp");
  assert.equal(small.headers.get("content-length"), String(body.length));
  assert.equal(small.headers.get("cache-control"), "public, max-age=60");
});

test("errors and unreadable images are passed on unchanged", async () => {
  const failure = Response.json({ error: "image_unavailable" }, { status: 502 });
  assert.equal(await smallImage(failure, width), failure);
  const odd = await smallImage(new Response("not an image", { headers: { "content-type": "image/png" } }), width);
  assert.equal(odd.headers.get("content-type"), "image/png");
  assert.equal(await odd.text(), "not an image");
});
