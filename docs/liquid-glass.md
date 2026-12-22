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

Blurred artwork is computed once by `SoftScene` on a very small canvas and
stretched. A CSS `filter: blur()` looks the same but is evaluated again whenever
something above it moves. `wallpaperTone` keeps the hue of a cover and moves its
lightness into a narrow bright band, so dark text is readable on every work.

## Material

`GlassSurface` adds four decorative layers to an element and leaves its
semantics, handlers and content alone:

1. **Backdrop** - an SVG filter used as `backdrop-filter`. The middle is frosted;
   the rim shows the scene refracted and much sharper. Larger surfaces are thicker
   glass and scatter more. Browsers without SVG backdrops draw the rim with WebGL,
   see [Browsers](#browsers).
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

## Motion and long lists

Opacity below 1, filters and masks on an ancestor switch a backdrop off, so sheets
and bars move with transforms and backgrounds fade by color. Opening a work grows
its cover out of the tile (`cover-morph.ts`) and adds a history entry, so the back
gesture returns to the same place in the list (`work-selection.ts`). A sheet can be
pulled down with the finger (`sheet-drag.ts`).

`CardGrid` renders cards in batches ahead of the scroll position, and every card is
memoized: changing a count or typing in the search renders only what changed.

## Browsers

Only Chromium draws SVG filters in `backdrop-filter`. Safari and Firefox accept the
syntax and draw nothing ([WebKit bug 245510](https://bugs.webkit.org/show_bug.cgi?id=245510)),
so `CSS.supports` is not enough and the user agent is checked as well. Those
browsers blur the middle natively and `scene-lens.ts` draws the refracted rim.

A page cannot read its own pixels, but the scene is known: wallpaper canvases and
same-origin images. The part beneath each surface is drawn again with WebGL 2 and
bent with the same profile as the SVG filter. One context serves all surfaces, and
frames are drawn only while something scrolls, loads or animates. Text and controls
beneath the rim are not part of that scene; they show through the blurred middle.
Elements describe themselves to it with a few attributes:

- `data-scene-fade="from to"` - a container masked towards its lower edge;
- `data-scene-faded` - a grayed card;
- `--scene-tilt` - rotation in degrees;
- `--scene-shade` - how much a backdrop darkens the scene beneath a sheet.

Libraries that snapshot the whole page into a texture were not used. A snapshot
of hundreds of card images takes far longer than a frame.

`prefers-reduced-motion` removes the movement. `prefers-reduced-transparency`,
`prefers-contrast: more` and `forced-colors` replace glass with solid surfaces.
