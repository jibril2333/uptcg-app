import assert from "node:assert/strict";
import test from "node:test";
import { simplify } from "../app/cards/simplified.ts";

test("both ways of writing a name become the same", () => {
  for (const [traditional, simplified] of [["驅魔少年", "驱魔少年"], ["紅蓮螺巖", "红莲螺岩"], ["新世紀福音戰士", "新世纪福音战士"]]) {
    assert.equal(simplify(traditional), simplified);
    assert.equal(simplify(simplified), simplified);
  }
  assert.equal(simplify("Re:Zero エリス"), "re:zero エリス");
});
