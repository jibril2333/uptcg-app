"use client";

import { cloneElement, useEffect, useId, useRef, type ReactElement, type ReactNode } from "react";
import { paintRim, stretchGlassFilter, surfaceGeometry, updateGlassFilter } from "./glass-filter";
import { frostFor, type GlassVariant } from "./liquid-optics";
import { addSceneLens } from "./scene-lens";

type SurfaceElement = ReactElement<{ children?: ReactNode; "data-liquid-glass"?: GlassVariant }>;

/** Turns an element into glass while keeping its semantics, handlers and content. */
export function GlassSurface({ children, variant = "regular" }: { children: SurfaceElement; variant?: GlassVariant }) {
  return cloneElement(children, { "data-liquid-glass": variant }, <GlassMaterial variant={variant} />, children.props.children);
}

/**
 * Chromium is the only engine that renders SVG filters in backdrop-filter.
 * Safari and Firefox accept the syntax and draw nothing, so CSS.supports alone
 * would leave them without any glass at all. They refract with WebGL instead.
 */
function filtersBackdrop() {
  return /Chrome|Chromium|Edg\//.test(navigator.userAgent) && CSS.supports("backdrop-filter", 'url("#glass")');
}

function GlassMaterial({ variant }: { variant: GlassVariant }) {
  const material = useRef<HTMLSpanElement>(null);
  const filter = useRef<SVGFilterElement>(null);
  const rim = useRef<HTMLCanvasElement>(null);
  const id = `glass-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  useEffect(() => {
    const layer = material.current;
    const owner = layer?.parentElement;
    if (!layer || !owner || !filter.current || !rim.current) return;
    const definition = filter.current;
    const highlight = rim.current;
    const backdrop = layer.querySelector(".liquid-material__backdrop")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const solid = matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)");
    const refracts = filtersBackdrop();
    const lens = refracts || variant === "clear" ? null : addSceneLens(owner, backdrop);
    let drawn = "";
    let settle = 0;
    let lightFrame = 0;

    const draw = () => {
      const geometry = surfaceGeometry(owner);
      if (!geometry) return;
      const next = `${geometry.width}x${geometry.height}/${geometry.radius}/${solid.matches}`;
      if (next === drawn) return;
      drawn = next;
      lens?.update(solid.matches ? null : geometry);
      if (solid.matches) {
        layer.style.removeProperty("--glass-refraction");
        return;
      }
      paintRim(highlight, geometry);
      layer.style.setProperty("--glass-frost", `${frostFor(geometry, variant) * 1.3}px`);
      if (refracts && updateGlassFilter(definition, geometry, variant)) {
        layer.style.setProperty("--glass-refraction", `url("#${id}")`);
      }
    };
    const resize = () => {
      if (!drawn) { draw(); return; }
      stretchGlassFilter(definition, owner.offsetWidth, owner.offsetHeight);
      window.clearTimeout(settle);
      settle = window.setTimeout(draw, 90);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(owner);
    draw();

    const light = (event: PointerEvent) => {
      if (still.matches || lightFrame) return;
      lightFrame = requestAnimationFrame(() => {
        lightFrame = 0;
        const bounds = owner.getBoundingClientRect();
        layer.style.setProperty("--glass-x", `${event.clientX - bounds.left}px`);
        layer.style.setProperty("--glass-y", `${event.clientY - bounds.top}px`);
      });
    };
    owner.addEventListener("pointermove", light, { passive: true });
    owner.addEventListener("pointerdown", light, { passive: true });
    solid.addEventListener("change", draw);
    return () => {
      lens?.remove();
      observer.disconnect();
      window.clearTimeout(settle);
      cancelAnimationFrame(lightFrame);
      owner.removeEventListener("pointermove", light);
      owner.removeEventListener("pointerdown", light);
      solid.removeEventListener("change", draw);
    };
  }, [id, variant]);

  return (
    <span ref={material} className="liquid-material" aria-hidden="true">
      <svg className="liquid-material__optics" focusable="false"><defs>
        <filter ref={filter} id={id} x="0" y="0" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB" />
      </defs></svg>
      <span className="liquid-material__backdrop" />
      <span className="liquid-material__light" />
      <canvas ref={rim} className="liquid-material__rim" />
    </span>
  );
}
