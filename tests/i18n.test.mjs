import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { STRINGS, MEAL_KEYS, translate } from "../src/i18n.mjs";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const serviceWorker = await readFile(new URL("../service-worker.js", import.meta.url), "utf8");

test("every localized page and attribute key exists in both complete dictionaries", () => {
  const keys = new Set();
  for (const match of html.matchAll(/data-i18n(?:-aria|-placeholder|-content)?="([A-Za-z][A-Za-z0-9]*)"/g)) keys.add(match[1]);
  assert.ok(keys.size >= 50, `expected a full page inventory, found ${keys.size} keys`);
  for (const language of ["en", "zh"]) {
    for (const key of keys) {
      assert.equal(typeof STRINGS[language][key], "string", `${language} is missing ${key}`);
      assert.ok(STRINGS[language][key].length > 0, `${language}.${key} is empty`);
    }
  }
});

test("all sample meal names and steps have distinct English and Chinese copy", () => {
  for (const [mealId, keys] of Object.entries(MEAL_KEYS)) {
    assert.equal(keys.length, 2, mealId);
    for (const key of keys) {
      assert.ok(STRINGS.en[key], `English copy missing for ${mealId}/${key}`);
      assert.ok(STRINGS.zh[key], `Chinese copy missing for ${mealId}/${key}`);
      assert.notEqual(STRINGS.en[key], STRINGS.zh[key], `copy was not translated for ${mealId}/${key}`);
    }
  }
});

test("translator substitutes dynamic values without leaking template tokens", () => {
  assert.equal(translate("notQuite", "zh", { lane: "本周内" }), "还差一点——这个日期更适合放在“本周内”，再试一次。");
  assert.equal(translate("restoredMany", "zh", { count: 3 }), "已从所选备份恢复 3 样食材。");
  assert.equal(translate("unknown-key", "zh"), "unknown-key");
});

test("offline shell precaches the locale module and only retires FridgeFlow caches", () => {
  assert.match(serviceWorker, /fridgeflow-v3/);
  assert.match(serviceWorker, /ignoreSearch: shell/);
  assert.match(serviceWorker, /\.\/src\/i18n\.mjs/);
  assert.match(serviceWorker, /key\.startsWith\("fridgeflow-"\)/);
});
