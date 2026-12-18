import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const languages = ["sv", "en", "ar", "tr", "ku", "fr", "es", "de", "so", "fa"];
const load = async language => JSON.parse(await readFile(new URL(`../src/i18n/locales/${language}.json`, import.meta.url), "utf8"));
const keys = (value, prefix = "") => Object.entries(value).flatMap(([key, item]) => typeof item === "object" && item !== null ? keys(item, `${prefix}${key}.`) : [`${prefix}${key}`]);

test("language resources share the same nonempty keys", async () => {
  const baseline = keys(await load("sv")).sort();
  for (const language of languages) {
    const resource = await load(language);
    assert.deepEqual(keys(resource).sort(), baseline, language);
    for (const section of Object.values(resource)) for (const value of Object.values(section)) assert.ok(typeof value === "string" && value.trim(), language);
  }
});
