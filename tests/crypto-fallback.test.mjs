import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import test from "node:test";
import { installCryptoFallback, sha256 } from "../app/crypto-fallback.ts";

test("the SHA-256 fallback matches the native digest at every padding boundary", () => {
  for (const length of [0, 1, 3, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000]) {
    const input = Uint8Array.from({ length }, (_, index) => (index * 31 + length) & 255);
    assert.equal(Buffer.from(sha256(input)).toString("hex"), createHash("sha256").update(input).digest("hex"), `${length} bytes`);
  }
});

test("missing browser functions are supplied over plain HTTP", async () => {
  const insecure = { getRandomValues: (bytes) => webcrypto.getRandomValues(bytes) };
  installCryptoFallback(insecure);
  const digest = await insecure.subtle.digest("SHA-256", new TextEncoder().encode("uptcg"));
  assert.equal(Buffer.from(digest).toString("hex"), createHash("sha256").update("uptcg").digest("hex"));
  await assert.rejects(insecure.subtle.digest("SHA-1", new Uint8Array()), /unavailable/);
  const ids = Array.from({ length: 50 }, () => insecure.randomUUID());
  assert.equal(new Set(ids).size, 50);
  for (const id of ids) assert.match(id, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
});

test("native browser functions are left alone", () => {
  const subtle = {}, randomUUID = () => "native";
  const secure = { subtle, randomUUID, getRandomValues() {} };
  installCryptoFallback(secure);
  assert.equal(secure.subtle, subtle);
  assert.equal(secure.randomUUID, randomUUID);
});
