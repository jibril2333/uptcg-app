import { PROFILE_SAMPLES, refractionProfile, rimSoftness, type LensGeometry } from "./liquid-optics";
import { coverCrop } from "./scene-geometry";

/**
 * Refraction for browsers that cannot filter the backdrop (Safari, Firefox).
 *
 * A page may not read its own pixels, but the scene under the glass is known:
 * a wallpaper canvas and same-origin images. The part beneath each surface is
 * drawn again with WebGL and bent along the rim. The frosted middle stays an
 * ordinary backdrop blur, so text and everything else still shows through.
 *
 * All surfaces share one context. Nothing is drawn while nothing moves.
 */
const SCENE = ".soft-scene, main img";
const TEXTURE_WIDTH = 384;
const MAX_TEXTURES = 72;
const MAX_DENSITY = 2;

type Texture = { handle: WebGLTexture; width: number; height: number };
type Item = {
  element: HTMLImageElement | HTMLCanvasElement;
  radius: number;
  tilt: number;
  position: [number, number];
  /** Container whose lower part fades out, with the fade as fractions of its height. */
  fade: { container: Element; from: number; to: number } | null;
};
type Surface = {
  /** Layer whose background is the tint; computed colors are always rgb(). */
  backdrop: Element;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  geometry: LensGeometry;
  owner: HTMLElement;
  peak: number;
  profile: Uint8Array;
  softness: number;
};

const VERTEX = `#version 300 es
in vec2 corner;
uniform vec2 size, center, extent;
uniform float tilt, flip;
out vec2 at, place;
void main() {
  at = corner * .5 + .5;
  vec2 offset = corner * extent;
  float c = cos(tilt), s = sin(tilt);
  place = center + vec2(offset.x * c - offset.y * s, offset.x * s + offset.y * c);
  vec2 clip = place / size * 2. - 1.;
  gl_Position = vec4(clip.x, clip.y * flip, 0, 1);
}`;

const PICTURE = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec4 crop;
uniform vec2 extent, fade;
uniform float radius, faded;
in vec2 at, place;
out vec4 color;
void main() {
  vec2 q = abs(at - .5) * 2. * extent - extent + radius;
  float inside = clamp(radius - length(max(q, 0.)) + .5, 0., 1.);
  vec3 seen = texture(picture, crop.xy + at * crop.zw).rgb;
  float gray = dot(seen, vec3(.213, .715, .072));
  seen = mix(seen, vec3(gray), faded * .8);
  float alpha = inside * mix(1., .58, faded) * (1. - clamp((place.y - fade.x) / max(1., fade.y - fade.x), 0., 1.));
  color = vec4(seen * alpha, alpha);
}`;

const GLASS = `#version 300 es
precision highp float;
uniform sampler2D scene, profile;
uniform vec2 size;
uniform float radius, bevel, peak, shade, softness;
uniform vec4 tint;
in vec2 place;
out vec4 color;
vec3 soft(vec2 p) {
  vec2 d = vec2(softness * 1.2) / size;
  vec2 uv = clamp(p / size, .002, .998);
  uv.y = 1. - uv.y;
  vec3 sum = vec3(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    sum += texture(scene, uv + vec2(x, y) * d).rgb * (x == 0 ? .5 : .25) * (y == 0 ? .5 : .25);
  }
  return sum;
}
void main() {
  vec2 p = place - size * .5;
  vec2 q = abs(p) - size * .5 + radius;
  vec2 o = max(q, 0.);
  float depth = radius - length(o) - min(max(q.x, q.y), 0.);
  vec2 normal = length(o) > 0. ? normalize(o) : (q.x > q.y ? vec2(1, 0) : vec2(0, 1));
  normal *= sign(p);
  float t = clamp(depth / bevel, 0., 1.);
  float rim = 1. - smoothstep(.35, .95, t);
  if (rim <= 0. || depth < -1.) { color = vec4(0); return; }
  vec2 bend = -normal * texture(profile, vec2((t * ${PROFILE_SAMPLES}. + .5) / ${PROFILE_SAMPLES + 1}., .5)).r * peak;
  vec3 seen = vec3(soft(place + bend * .95).r, soft(place + bend).g, soft(place + bend * 1.05).b);
  seen = clamp(mix(vec3(dot(seen, vec3(.213, .715, .072))), seen, 1.7), 0., 1.) * (1. - shade);
  color = vec4(mix(seen, tint.rgb, tint.a) * rim, rim);
}`;

function createRenderer() {
  const output = document.createElement("canvas");
  const gl = output.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const link = (fragment: string) => {
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(program, 0, "corner");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    const names = new Map<string, WebGLUniformLocation | null>();
    return { program, at: (name: string) => {
      if (!names.has(name)) names.set(name, gl.getUniformLocation(program, name));
      return names.get(name)!;
    } };
  };
  const picture = link(PICTURE);
  const glass = link(GLASS);
  if (!picture || !glass) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  const texture = (filter: number) => {
    const handle = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, handle);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return handle;
  };
  const scene = texture(gl.LINEAR);
  const profile = texture(gl.LINEAR);
  const target = gl.createFramebuffer();
  let sceneWidth = 0;
  let sceneHeight = 0;

  return {
    gl,
    output,
    upload(source: ImageBitmap | HTMLCanvasElement): Texture {
      const handle = texture(gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      return { handle, width: source.width, height: source.height };
    },
    /** Starts a new scene in CSS pixels, at `density` texels per pixel. */
    begin(width: number, height: number, density: number) {
      const columns = Math.round(width * density);
      const rows = Math.round(height * density);
      if (columns > output.width || rows > output.height) {
        output.width = Math.max(output.width, columns);
        output.height = Math.max(output.height, rows);
      }
      gl.bindTexture(gl.TEXTURE_2D, scene);
      if (columns !== sceneWidth || rows !== sceneHeight) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        sceneWidth = columns;
        sceneHeight = rows;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);
      gl.viewport(0, 0, columns, rows);
      gl.clearColor(0.937, 0.961, 0.988, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(picture.program);
      gl.uniform2f(picture.at("size"), width, height);
      gl.uniform1f(picture.at("flip"), -1);
    },
    draw(image: Texture, box: { x: number; y: number; width: number; height: number }, look: { crop: number[]; radius: number; tilt: number; fade: [number, number]; faded: boolean }) {
      gl.bindTexture(gl.TEXTURE_2D, image.handle);
      gl.uniform2f(picture.at("center"), box.x, box.y);
      gl.uniform2f(picture.at("extent"), box.width / 2, box.height / 2);
      gl.uniform1f(picture.at("tilt"), look.tilt);
      gl.uniform4fv(picture.at("crop"), look.crop);
      gl.uniform1f(picture.at("radius"), look.radius);
      gl.uniform2fv(picture.at("fade"), look.fade);
      gl.uniform1f(picture.at("faded"), Number(look.faded));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Bends the scene along the rim and copies it to the surface. */
    finish(surface: Surface, tint: number[], shade: number, columns: number, rows: number) {
      const { width, height, radius, bevel } = surface.geometry;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      gl.viewport(0, output.height - rows, columns, rows);
      gl.useProgram(glass.program);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, profile);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, surface.profile.length, 1, 0, gl.RED, gl.UNSIGNED_BYTE, surface.profile);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scene);
      gl.uniform1i(glass.at("scene"), 0);
      gl.uniform1i(glass.at("profile"), 1);
      gl.uniform2f(glass.at("size"), width, height);
      gl.uniform2f(glass.at("center"), width / 2, height / 2);
      gl.uniform2f(glass.at("extent"), width / 2, height / 2);
      gl.uniform1f(glass.at("flip"), -1);
      gl.uniform1f(glass.at("tilt"), 0);
      gl.uniform1f(glass.at("radius"), Math.max(1, Math.min(radius, width / 2, height / 2)));
      gl.uniform1f(glass.at("bevel"), bevel);
      gl.uniform1f(glass.at("peak"), surface.peak);
      gl.uniform1f(glass.at("shade"), shade);
      gl.uniform1f(glass.at("softness"), surface.softness);
      gl.uniform4fv(glass.at("tint"), tint);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      surface.context.clearRect(0, 0, columns, rows);
      surface.context.drawImage(output, 0, 0, columns, rows, 0, 0, columns, rows);
    },
  };
}

let renderer: ReturnType<typeof createRenderer> = null;
let started = false;
let frame = 0;
let movingUntil = 0;
const surfaces = new Set<Surface>();
const visible = new Set<Element>();
const items = new WeakMap<Element, Item>();
const textures = new Map<string, Texture | null>();
let drawn = new WeakMap<HTMLCanvasElement, { texture: Texture; ready: string }>();

/** Redraws the refraction, and keeps doing so for `duration` ms while something moves. */
export function invalidateScene(duration = 0) {
  if (!renderer || !surfaces.size) return;
  movingUntil = Math.max(movingUntil, performance.now() + duration);
  if (!frame) frame = requestAnimationFrame(render);
}

function describe(element: HTMLImageElement | HTMLCanvasElement): Item {
  const style = getComputedStyle(element);
  const parent = element.parentElement ? getComputedStyle(element.parentElement) : null;
  const container = element.closest("[data-scene-fade]");
  const [from, to] = container?.getAttribute("data-scene-fade")?.split(" ").map(Number) ?? [1, 1];
  const [x, y] = style.objectPosition.split(" ").map((value) => value.endsWith("%") ? Number.parseFloat(value) / 100 : 0.5);
  return {
    element,
    fade: container ? { container, from, to } : null,
    position: [x, y ?? 0.5],
    radius: Number.parseFloat(style.borderTopLeftRadius) || (parent?.overflow === "hidden" ? Number.parseFloat(parent.borderTopLeftRadius) : 0) || 0,
    tilt: (Number.parseFloat(style.getPropertyValue("--scene-tilt")) || 0) * Math.PI / 180,
  };
}

function textureFor(element: HTMLImageElement | HTMLCanvasElement): Texture | null {
  if (!renderer) return null;
  if (element instanceof HTMLCanvasElement) {
    const { ready } = element.dataset;
    if (!ready) return null;
    const known = drawn.get(element);
    if (known?.ready === ready) return known.texture;
    if (known) renderer.gl.deleteTexture(known.texture.handle);
    const texture = renderer.upload(element);
    drawn.set(element, { texture, ready });
    return texture;
  }
  if (!element.complete || !element.naturalWidth) return null;
  const key = element.currentSrc || element.src;
  const known = textures.get(key);
  if (known !== undefined) {
    if (known) { textures.delete(key); textures.set(key, known); }
    return known;
  }
  textures.set(key, null);
  const width = Math.min(TEXTURE_WIDTH, element.naturalWidth);
  const height = Math.max(1, Math.round(element.naturalHeight * width / element.naturalWidth));
  // Decoding and scaling happen away from the main thread where possible.
  createImageBitmap(element, { resizeWidth: width, resizeHeight: height, resizeQuality: "medium" })
    .catch(() => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.drawImage(element, 0, 0, width, height);
      return canvas;
    })
    .then((bitmap) => {
      if (!renderer || !textures.has(key)) return;
      textures.set(key, renderer.upload(bitmap));
      if ("close" in bitmap) bitmap.close();
      for (const [old, texture] of textures) {
        if (textures.size <= MAX_TEXTURES) break;
        if (texture) { renderer.gl.deleteTexture(texture.handle); textures.delete(old); }
      }
      invalidateScene();
    })
    .catch(() => {});
  return null;
}

function render(now: number) {
  frame = 0;
  if (!renderer || renderer.gl.isContextLost()) return;
  const density = Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
  const scene = [...visible].flatMap((element) => {
    if (!element.isConnected) { visible.delete(element); return []; }
    const item = items.get(element);
    if (!item) return [];
    return [{ item, box: element.getBoundingClientRect(), fade: item.fade?.container.getBoundingClientRect() }];
  });

  for (const surface of surfaces) {
    const { canvas, geometry, owner } = surface;
    const bounds = owner.getBoundingClientRect();
    if (!bounds.width || bounds.bottom < 0 || bounds.top > innerHeight || bounds.right < 0 || bounds.left > innerWidth) continue;
    const { width, height } = geometry;
    const columns = Math.round(width * density);
    const rows = Math.round(height * density);
    if (canvas.width !== columns || canvas.height !== rows) { canvas.width = columns; canvas.height = rows; }
    renderer.begin(width, height, density);
    for (const { box, fade, item } of scene) {
      if (box.right < bounds.left || box.left > bounds.right || box.bottom < bounds.top || box.top > bounds.bottom) continue;
      const texture = textureFor(item.element);
      if (!texture) continue;
      const isCanvas = item.element instanceof HTMLCanvasElement;
      const size = item.tilt ? { width: item.element.offsetWidth, height: item.element.offsetHeight } : box;
      renderer.draw(texture, {
        x: box.left + box.width / 2 - bounds.left,
        y: box.top + box.height / 2 - bounds.top,
        width: size.width,
        height: size.height,
      }, {
        crop: isCanvas ? [0, 0, 1, 1] : coverCrop(texture, size, item.position),
        fade: fade && item.fade ? [fade.top + fade.height * item.fade.from - bounds.top, fade.top + fade.height * item.fade.to - bounds.top] : [1e6, 2e6],
        faded: Boolean(item.element.closest("[data-scene-faded]")),
        radius: item.radius,
        tilt: item.tilt,
      });
    }
    const [red = 255, green = 255, blue = 255, alpha = 1] = getComputedStyle(surface.backdrop).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [];
    const shade = Number.parseFloat(getComputedStyle(owner).getPropertyValue("--scene-shade")) || 0;
    renderer.finish(surface, [red / 255, green / 255, blue / 255, alpha], shade, columns, rows);
  }
  if (now < movingUntil) frame = requestAnimationFrame(render);
}

/** Phones take the context away from pages in the background; it is rebuilt on return. */
function connect() {
  textures.clear();
  drawn = new WeakMap();
  renderer = createRenderer();
  renderer?.output.addEventListener("webglcontextlost", () => {
    renderer = null;
    const retry = () => {
      if (document.hidden || renderer) return;
      document.removeEventListener("visibilitychange", retry);
      connect();
      invalidateScene();
    };
    document.addEventListener("visibilitychange", retry);
    window.setTimeout(retry, 500);
  });
}

function start() {
  if (started) return Boolean(renderer);
  started = true;
  connect();
  if (!renderer) return false;

  const watcher = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) { visible.delete(target); continue; }
      if (!items.has(target)) items.set(target, describe(target as HTMLImageElement));
      visible.add(target);
    }
    invalidateScene();
  }, { rootMargin: "120px" });
  const watch = (root: ParentNode) => root.querySelectorAll<HTMLElement>(SCENE).forEach((element) => {
    if (!element.closest("[data-liquid-glass]")) watcher.observe(element);
  });
  watch(document);
  new MutationObserver((records) => {
    for (const record of records) record.addedNodes.forEach((node) => {
      if (!(node instanceof Element)) return;
      if (node.matches(SCENE) && !node.closest("[data-liquid-glass]")) watcher.observe(node);
      watch(node);
    });
    invalidateScene();
  }).observe(document.body, { childList: true, subtree: true });

  const redraw = () => invalidateScene();
  window.addEventListener("scroll", redraw, { capture: true, passive: true });
  window.addEventListener("resize", redraw);
  document.addEventListener("load", redraw, true);
  for (const type of ["transitionrun", "animationstart"]) document.addEventListener(type, () => invalidateScene(650));
  return true;
}

/** Adds a refracted rim to one surface. Returns null when WebGL is unavailable. */
export function addSceneLens(owner: HTMLElement, backdrop: Element) {
  if (!start()) return null;
  const canvas = document.createElement("canvas");
  canvas.className = "liquid-material__lens";
  const context = canvas.getContext("2d");
  if (!context) return null;
  backdrop.after(canvas);
  let surface: Surface | null = null;
  return {
    update(geometry: LensGeometry | null) {
      if (surface) surfaces.delete(surface);
      surface = null;
      canvas.hidden = !geometry;
      if (!geometry) return;
      const profile = refractionProfile(geometry);
      const peak = Math.max(...profile) || 1;
      surface = { backdrop, canvas, context, geometry, owner, peak, profile: Uint8Array.from(profile, (shift) => Math.round(shift / peak * 255)), softness: rimSoftness(geometry, "regular") };
      surfaces.add(surface);
      invalidateScene();
    },
    remove() {
      if (surface) surfaces.delete(surface);
      canvas.remove();
    },
  };
}
