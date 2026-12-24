import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../app/api/app-login/route.ts";

const state = "0123456789abcdef";
const token = "eyJhbGciOiJSUzI1NiJ9.eyJleHAiOjF9.c2ln_-";

function open(query, headers = {}) {
  return GET(new Request(`http://localhost/api/app-login?${new URLSearchParams(query)}`, { headers }));
}

test("the app receives the login the request came with", () => {
  const response = open({ state }, { "cf-access-jwt-assertion": token });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  const target = new URL(response.headers.get("location"));
  assert.equal(target.protocol, "io.github.jibril2333.uadeck:");
  assert.equal(target.host, "login");
  assert.deepEqual(Object.fromEntries(target.searchParams), { state, token });
});

test("nothing is handed over without a login or a proper state", () => {
  for (const [query, headers, status] of [
    [{ state }, {}, 404],
    [{ state }, { "cf-access-jwt-assertion": "not a token" }, 404],
    [{ state }, { cookie: `CF_Authorization=${token}` }, 404],
    [{}, { "cf-access-jwt-assertion": token }, 400],
    [{ state: "short" }, { "cf-access-jwt-assertion": token }, 400],
    [{ state: `${state}&x` }, { "cf-access-jwt-assertion": token }, 400],
  ]) {
    const response = open(query, headers);
    assert.equal(response.status, status);
    assert.equal(response.headers.get("location"), null);
  }
});
