import test from "node:test";
import assert from "node:assert/strict";
import { shouldShowFooter } from "../src/footerVisibility.ts";

test("footer appears on the public content pages", () => {
  for (const path of ["/", "/about", "/contact", "/about/"]) assert.equal(shouldShowFooter(path), true, path);
});

test("footer is excluded from menu, authentication and ordering paths", () => {
  for (const path of ["/menu", "/menu/food", "/menu/product/item", "/cart", "/login", "/signup", "/checkout", "/payment", "/kassan", "/demo/checkout", "/demo/order/test"]) assert.equal(shouldShowFooter(path), false, path);
  assert.equal(shouldShowFooter("/", true), false);
  assert.equal(shouldShowFooter("/menu-info"), true);
});
