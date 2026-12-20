import test from "node:test";
import assert from "node:assert/strict";
import { applyLiveCatalog, demoCategories, getDemoProduct } from "../src/demo/menuData.ts";

test("live catalog replaces visible prices while retaining legacy cart lookup", () => {
  const legacy = getDemoProduct("demo:chicken-shawarma:arabic");
  assert.ok(legacy);
  applyLiveCatalog({
    categories: [{ id: "chicken-shawarma", name: "Kycklingshawarma" }],
    products: [{ id: "chicken-shawarma-arabic", category_id: "chicken-shawarma", name: "Arabisk shawarma",
      description: "", price_ore: 12500, image_url: null, available: true,
      groups: [{ id: "chicken-shawarma-arabic-size", name: "Storlek", kind: "single", required: true,
        options: [{ id: "chicken-shawarma-arabic-size-xl", name: "XL", price_ore: 7500 }] }] }],
  });
  assert.equal(demoCategories[0].products[0].priceOre, 12500);
  assert.equal(demoCategories[0].products[0].customizationGroups[0].options[0].priceOre, 7500);
  assert.equal(getDemoProduct("demo:chicken-shawarma:arabic"), legacy);
  assert.equal(getDemoProduct("chicken-shawarma-arabic")?.backendId, "chicken-shawarma-arabic");
});
