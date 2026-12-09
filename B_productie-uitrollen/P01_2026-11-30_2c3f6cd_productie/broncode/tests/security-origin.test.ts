import { test } from "node:test";
import assert from "node:assert/strict";
import { loopbackTwins, requireSameOrigin } from "../src/lib/security";

const post = (url: string, origin?: string) => new Request(url, { method: "POST", headers: origin ? { origin } : {} });

test("local app accepts localhost and 127.0.0.1 on the same port, nothing else", () => {
  delete process.env.VERCEL; delete process.env.DATABASE_URL;
  assert.deepEqual(loopbackTwins("http://localhost:3100"), ["http://127.0.0.1:3100"]);
  assert.deepEqual(loopbackTwins("http://127.0.0.1:3100"), ["http://localhost:3100"]);
  assert.doesNotThrow(() => requireSameOrigin(post("http://localhost:3100/api/pin", "http://127.0.0.1:3100")));
  assert.doesNotThrow(() => requireSameOrigin(post("http://localhost:3100/api/pin", "http://localhost:3100")));
  for (const bad of ["http://127.0.0.1:3200", "http://evil.test", "https://localhost:3100", "http://0.0.0.0:3100", "null"])
    assert.throws(() => requireSameOrigin(post("http://localhost:3100/api/pin", bad)), /eigen applicatie/, bad);
  assert.throws(() => requireSameOrigin(post("http://localhost:3100/api/pin")), /eigen applicatie/, "missing origin");
});

test("hosted or shared-database deployments get no loopback exception", () => {
  process.env.VERCEL = "1";
  assert.deepEqual(loopbackTwins("http://localhost:3100"), []);
  assert.throws(() => requireSameOrigin(post("http://localhost:3100/api/pin", "http://127.0.0.1:3100")), /eigen applicatie/);
  delete process.env.VERCEL; process.env.DATABASE_URL = "postgres://example.invalid/db";
  assert.deepEqual(loopbackTwins("http://127.0.0.1:3100"), []);
  delete process.env.DATABASE_URL;
});
