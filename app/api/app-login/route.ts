/** URL scheme the iOS app waits for while it shows the login. */
const APP_SCHEME = "io.github.jibril2333.uadeck";

/**
 * Hands the iOS app the login of whoever opens this address. With Cloudflare
 * Access in front of the site only a browser can log in, so the app opens this
 * address in one and takes the token from the redirect. It is the token the
 * request came with: nobody gets in here who was not in already.
 */
export function GET(request: Request) {
  const headers = { "cache-control": "no-store", "referrer-policy": "no-referrer" };
  const state = new URL(request.url).searchParams.get("state") ?? "";
  if (!/^[\w-]{16,128}$/.test(state)) return Response.json({ error: "invalid_state" }, { headers, status: 400 });
  const token = request.headers.get("cf-access-jwt-assertion") ?? "";
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return Response.json({ error: "no_login" }, { headers, status: 404 });
  return new Response(null, {
    headers: { ...headers, location: `${APP_SCHEME}://login?${new URLSearchParams({ state, token })}` },
    status: 302,
  });
}
