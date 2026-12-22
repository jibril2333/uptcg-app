# Liquid Glass

A web interpretation of Apple's Liquid Glass. Content runs edge to edge; glass is
only used for the controls floating above it: navigation, filter bars, the back
button, sheets, the deck editor and the home widgets. Cards and list rows are
content and never sample the backdrop, because there can be hundreds of them.

## Scene

Glass without something behind it is a white box. `WorkThemeProvider` therefore
draws a fixed wallpaper from the colors and cover of the current work, the home
page starts with a wall of covers, and series pages extend their cover beneath
the sidebar.

## Material

`GlassSurface` adds four decorative layers to an element and leaves its
semantics, handlers and content alone:

1. **Backdrop** - an SVG filter used as `backdrop-filter`. The middle is frosted;
   the rim shows the scene refracted and much sharper.
2. **Tint** - white, dense enough for dark text over any artwork.
3. **Light** - a soft highlight under the pointer, on hover and press.
4. **Rim** - a canvas with the light caught by the edge.

`liquid-optics.ts` holds the geometry. The rim is a convex squircle, and each ray
through it is bent with Snell's law (index 1.5), so the edge shows content from
further inside. The reach is capped: without a limit the rim breaks up into loose
fragments. Red, green and blue are displaced by slightly different amounts. The
highlight comes from the angle between the edge normal and a lamp at the top left.

Textures are cached by size. While a surface is resizing its texture is stretched,
and it is redrawn once the size settles. Pointer movement only sets two CSS
variables and never re-renders React.

## Navigation

`SiteNavigation` lives in the layout, so the glass stays in place while pages
change. `LensNavigation` marks the current page with a clear lens. Pressing lifts
it above the labels, which it then refracts; dragging moves it, and releasing opens
the link beneath it. Clicks and the keyboard use ordinary links.

On narrow screens the tab bar shrinks to the current page while scrolling down and
returns on the way up. The deck editor becomes an accessory above the tab bar and
moves beside it when it shrinks.

## Browsers

Only Chromium draws SVG filters in `backdrop-filter`. Safari and Firefox accept the
syntax and draw nothing ([WebKit bug 245510](https://bugs.webkit.org/show_bug.cgi?id=245510)),
so `CSS.supports` is not enough and the user agent is checked as well. Those
browsers get blur, tint, rim and light, without refraction.

`prefers-reduced-motion` removes the movement. `prefers-reduced-transparency`,
`prefers-contrast: more` and `forced-colors` replace glass with solid surfaces.
