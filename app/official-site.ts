export const officialOrigin = "https://www.unionarena-tcg.com";

/** The official site drops a connection now and then; a second try succeeds. */
export async function requestOfficial(path: string, accept: string, timeout = 10_000) {
  const request = () => fetch(`${officialOrigin}${path}`, {
    headers: { Accept: accept, "User-Agent": "UPTCG/1.0" },
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
  });
  return request().catch(request);
}

const placeholder = "/assets/no-cover.webp";

/**
 * Passes on the first of several official images that exists; nothing is stored.
 * Without any, a neutral cover is shown, and only briefly kept by browsers: the
 * artwork may be published any day.
 */
export async function officialImageResponse(paths: string[], maxAge: number) {
  for (const path of paths) {
    try {
      const upstream = await requestOfficial(path, "image/*");
      const contentType = upstream.headers.get("content-type") || "";
      if (!upstream.ok || !contentType.startsWith("image/")) {
        await upstream.body?.cancel();
        continue;
      }
      return new Response(upstream.body, {
        headers: {
          "cache-control": `public, max-age=${maxAge}`,
          "content-type": contentType,
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      // The official site did not answer; the next address would not help.
      return Response.json({ error: "image_unavailable" }, { status: 502 });
    }
  }
  return new Response(null, { status: 302, headers: { "cache-control": "public, max-age=3600", location: placeholder } });
}
