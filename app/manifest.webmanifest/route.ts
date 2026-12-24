import type { MetadataRoute } from "next";
import { SITE_ICON, SITE_NAME, SITE_SHORT_NAME } from "../site";

/** Opened from the home screen, every page belongs to the app. Without a scope a
 *  phone takes only the pages beneath the one the icon was made on, and shows
 *  the others in a browser. The icon opens the page it was made on.
 *
 *  This is a route and not app/manifest.ts because the link made for that file
 *  asks without cookies, which a login page in front of the site refuses. */
export function GET() {
  const manifest: MetadataRoute.Manifest = {
    name: SITE_NAME,
    short_name: SITE_SHORT_NAME,
    scope: "/",
    display: "standalone",
    icons: [
      { src: "/icon-180.png", sizes: "180x180", type: "image/png" },
      { src: SITE_ICON, sizes: "any", type: "image/svg+xml" },
    ],
  };
  return Response.json(manifest, { headers: { "content-type": "application/manifest+json" } });
}
