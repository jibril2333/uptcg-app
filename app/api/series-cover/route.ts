const officialOrigin = "https://www.unionarena-tcg.com";
const placeholder = "/assets/no-cover.webp";

/** Main visuals of the product pages, in the language of the bundled covers first. */
function candidates(code: string) {
  const product = `${code.toLowerCase()}-1/img_mv.jpg`;
  return ["boosters", "decks"].flatMap((kind) => ["tc", "jp"].map((site) => `/${site}/images/products/${kind}/${product}`));
}

function requestCover(path: string) {
  return fetch(`${officialOrigin}${path}`, {
    headers: { Accept: "image/*", "User-Agent": "UPTCG/1.0" },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

/** A placeholder is kept only briefly: the visual may be published any day. */
function withoutCover(request: Request) {
  return new Response(null, {
    status: 302,
    headers: { "cache-control": "public, max-age=3600", location: new URL(placeholder, request.url).pathname },
  });
}

/** Cover of a work that is not bundled. It is passed through, not stored. */
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code")?.toUpperCase() ?? "";
  if (!/^[A-Z0-9]{1,16}$/.test(code)) return Response.json({ error: "invalid_code" }, { status: 400 });

  for (const path of candidates(code)) {
    try {
      // The official site drops a connection now and then; a second try succeeds.
      const upstream = await requestCover(path).catch(() => requestCover(path));
      const contentType = upstream.headers.get("content-type") || "";
      if (!upstream.ok || !contentType.startsWith("image/")) {
        await upstream.body?.cancel();
        continue;
      }
      return new Response(upstream.body, {
        headers: {
          "cache-control": "public, max-age=604800",
          "content-type": contentType,
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      // The official site did not answer; the next address would not help.
      return Response.json({ error: "image_unavailable" }, { status: 502 });
    }
  }
  return withoutCover(request);
}
