import assert from "node:assert/strict";
import test from "node:test";
import { ENERGY_HUES, palette } from "../app/components/palette.ts";
import { workPalette, workTheme } from "../app/components/work-theme.ts";

test("work themes are stable, case-insensitive and support newly synced works", () => {
  assert.deepEqual(workTheme("eva"), workTheme("EVA"));
  assert.notDeepEqual(workTheme("EVA"), workTheme("MST"));
  assert.deepEqual(workTheme("NEW-WORK"), workTheme("NEW-WORK"));
  assert.match(workTheme("NEW-WORK")["--fill"], /^#[\da-f]{6}$/);
  assert.equal(workPalette("EVA")["--fill"], workTheme("EVA")["--fill"]);
});

test("deck color takes precedence and leaving a work releases its theme", () => {
  assert.deepEqual(workTheme("EVA", "赤"), palette(ENERGY_HUES.赤));
  assert.deepEqual(workTheme("MST", "緑"), palette(ENERGY_HUES.緑));
  assert.equal(workTheme("", "赤"), undefined);
  assert.deepEqual(workTheme("EVA", "unknown"), workTheme("EVA"));
});

test("unrecognized values cannot inject styles or inherit prototype properties", () => {
  for (const invalid of ["</style>", "EVA; color:red", "a".repeat(17)]) {
    assert.equal(workTheme(invalid), undefined);
    assert.match(workPalette(invalid)["--fill"], /^#[\da-f]{6}$/);
  }
  for (const color of ["constructor", "toString", "__proto__"]) {
    assert.deepEqual(workTheme("EVA", color), workTheme("EVA"));
  }
});
