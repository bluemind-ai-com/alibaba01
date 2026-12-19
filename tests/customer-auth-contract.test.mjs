import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const auth = readFileSync(new URL("../src/customerAuth.ts", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/layouts/AppLayout.tsx", import.meta.url), "utf8");
const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

test("customer auth refreshes same-origin and never persists an access token", () => {
  assert.match(auth, /const api = "\/api\/v1"/);
  assert.match(auth, /let accessToken: string \| null = null/);
  assert.match(auth, /fetch\(`\$\{api\}\/auth\/refresh`/);
  assert.match(auth, /credentials: "same-origin"/);
  assert.doesNotMatch(auth, /localStorage\.setItem\(key/);
  assert.doesNotMatch(auth, /sessionStorage\.setItem\(key/);
  assert.equal(vercel.rewrites[0].source, "/api/v1/:path*");
});

test("email and Google auth share session handling; offline refresh and logout are retryable", () => {
  assert.match(auth, /authenticate\("\/auth\/login"/);
  assert.match(auth, /authenticate\("\/auth\/register"/);
  assert.match(auth, /fetch\(`\$\{api\}\/auth\/google`/);
  assert.match(auth, /saveSession\(result\)/);
  assert.match(auth, /if \(result\.user\.role !== "customer"\)/);
  assert.match(layout, /customerSessionError/);
  assert.match(layout, /signOut\(\)\.then[\s\S]*?\.catch/);
});
