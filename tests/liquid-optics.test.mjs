import assert from "node:assert/strict";
import test from "node:test";
import { bevelFor, createLensPixels, createRimPixels, edgeField, refractionProfile } from "../app/components/liquid-optics.ts";

const surface = (width, height, radius) => ({ width, height, radius, bevel: bevelFor(width, height) });
const surfaces = [surface(57, 54, 999), surface(362, 62, 999), surface(238, 872, 30), surface(900, 553, 34), surface(992, 48, 999), surface(48, 48, 24)];

test("the rim refracts most at the outer edge and is still where the glass turns flat", () => {
  for (const geometry of surfaces) {
    const profile = refractionProfile(geometry);
    assert.equal(profile.at(-1), 0);
    assert.ok(profile[0] > geometry.bevel * 0.5, "visible bend at the edge");
    // The very edge has no height yet, so the bend peaks just inside it.
    const peak = profile.indexOf(Math.max(...profile));
    assert.ok(peak < profile.length * 0.1, `peak at ${peak}`);
    for (let index = peak + 1; index < profile.length; index++) {
      assert.ok(profile[index] <= profile[index - 1] + 1e-9, `profile rises at ${index}`);
    }
  }
});

test("edge normals point outwards and mirror each other", () => {
  const box = { width: 200, height: 80, radius: 30 };
  assert.deepEqual(edgeField(2, 40, box), { depth: 2, nx: -1, ny: 0 });
  assert.deepEqual(edgeField(198, 40, box), { depth: 2, nx: 1, ny: 0 });
  assert.equal(edgeField(100, 2, box).ny, -1);
  assert.equal(edgeField(100, 78, box).ny, 1);
  const corner = edgeField(12, 12, box);
  assert.ok(corner.nx < 0 && Math.abs(corner.nx - corner.ny) < 1e-9);
  assert.ok(edgeField(0.5, 0.5, box).depth < 0, "outside the rounded corner");
});

test("refraction never samples beyond the surface, including color dispersion", () => {
  for (const geometry of surfaces) {
    const { columns, rows, pixels, peak } = createLensPixels(geometry);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        if (edgeField(x + 0.5, y + 0.5, geometry).depth < 0) continue;
        const offset = (y * columns + x) * 4;
        const reach = peak * 1.05 / 127;
        const sx = x + 0.5 + reach * (pixels[offset] - 128);
        const sy = y + 0.5 + reach * (pixels[offset + 1] - 128);
        assert.ok(sx >= 0 && sx <= geometry.width && sy >= 0 && sy <= geometry.height, `${geometry.width}x${geometry.height} escaped at ${x},${y}`);
      }
    }
  }
});

test("the lens texture is opaque, neutral in the middle and masked to the rim", () => {
  for (const geometry of surfaces) {
    const { columns, rows, pixels } = createLensPixels(geometry, 2);
    assert.equal(columns, geometry.width * 2);
    assert.equal(pixels.length, columns * rows * 4);
    const middle = (Math.floor(rows / 2) * columns + Math.floor(columns / 2)) * 4;
    assert.deepEqual([...pixels.slice(middle, middle + 4)], [128, 128, 0, 255]);
    const edge = Math.floor(rows / 2) * columns * 4;
    assert.ok(pixels[edge] > 128, "left edge looks towards the middle");
    assert.equal(pixels[edge + 2], 255);
  }
});

test("the rim is brightest towards the lamp and leaves the middle clear", () => {
  const geometry = surface(300, 200, 30);
  const { columns, rows, pixels } = createRimPixels(geometry, 1);
  const alpha = (x, y) => pixels[(y * columns + x) * 4 + 3];
  assert.ok(alpha(150, 0) > alpha(150, rows - 1));
  assert.ok(alpha(150, rows - 1) > 0);
  assert.equal(alpha(150, 100), 0);
  assert.equal(alpha(0, 0), 0, "outside the rounded corner");
});
