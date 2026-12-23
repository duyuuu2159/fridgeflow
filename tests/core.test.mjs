import test from "node:test";
import assert from "node:assert/strict";
import {
  bucketForDays, bucketForItem, daysUntil, evaluatePlacement, formatRelativeDate,
  normalizeItems, parseBackup, sortByUrgency, suggestMeals,
} from "../src/core.mjs";
import { makeDemoItems, MEALS } from "../src/data.mjs";

const TODAY = "2026-12-20";

test("date math uses calendar days and handles leap day", () => {
  assert.equal(daysUntil("2026-12-21", TODAY), 1);
  assert.equal(daysUntil("2026-12-19", TODAY), -1);
  assert.equal(daysUntil("2024-03-01", "2024-02-28"), 2);
  assert.equal(daysUntil("2026-02-30", TODAY), null);
});

test("four-digit ISO dates before year 100 keep exact calendar days", () => {
  assert.equal(daysUntil("0001-01-02", "0001-01-01"), 1);
  assert.equal(daysUntil("0004-03-01", "0004-02-28"), 2);
  assert.equal(daysUntil("0099-03-01", "0099-02-28"), 1);
  assert.equal(daysUntil("0000-01-01", "0001-01-01"), null);
});

test("sort buckets have inclusive, documented boundaries", () => {
  assert.equal(bucketForDays(-1), "review");
  assert.equal(bucketForDays(0), "first");
  assert.equal(bucketForDays(2), "first");
  assert.equal(bucketForDays(3), "week");
  assert.equal(bucketForDays(6), "week");
  assert.equal(bucketForDays(7), "later");
  assert.equal(bucketForDays(null), "later");
});

test("date review is explicit instead of labeling a past date as safe or expired", () => {
  assert.equal(bucketForItem({ dueDate: "2026-12-19" }, TODAY), "review");
  assert.equal(formatRelativeDate("2026-12-19", TODAY), "Date set 1 day ago · Dec 19");
  assert.match(formatRelativeDate("2026-12-21", TODAY, "zh-CN"), /^明天 · /);
  assert.match(formatRelativeDate("2026-12-19", TODAY, "zh-CN"), /^已过 1 天 · /);
  assert.equal(formatRelativeDate("", TODAY, "zh-CN"), "未填写日期");
});

test("placement gives a concrete correction and preserves the expected bucket", () => {
  const item = { dueDate: "2026-12-24" };
  assert.deepEqual(evaluatePlacement(item, "first", TODAY), {
    correct: false,
    expectedBucket: "week",
    bucket: { id: "week", label: "This week", hint: "3–6 days", color: "sky" },
  });
});

test("import normalization bounds entries and ignores malformed or empty records", () => {
  const items = normalizeItems([
    { id: "same", name: "  Spinach  ", category: "produce", dueDate: "2026-12-22" },
    { id: "same", name: "  ", category: "produce" },
    { id: "same", name: "Eggs", category: "protein", dueDate: "nonsense" },
  ], (() => { let id = 0; return () => `new-${++id}`; })());
  assert.equal(items.length, 2);
  assert.deepEqual(items.map(({ id, name, dueDate, category }) => ({ id, name, dueDate, category })), [
    { id: "same", name: "Spinach", dueDate: "2026-12-22", category: "produce" },
    { id: "new-1", name: "Eggs", dueDate: "", category: "protein" },
  ]);
});

test("urgency ordering is stable for equal dates and places undated entries last", () => {
  const items = [
    { id: "u", name: "Yogurt", dueDate: "" },
    { id: "b", name: "Eggs", dueDate: "2026-12-21" },
    { id: "a", name: "Bread", dueDate: "2026-12-21" },
  ];
  assert.deepEqual(sortByUrgency(items, TODAY).map((item) => item.id), ["a", "b", "u"]);
});

test("meal ideas match current ingredients and favor foods due soon", () => {
  const pantry = makeDemoItems(new Date(2026, 11, 20));
  const ranked = suggestMeals(pantry, MEALS, TODAY);
  assert.ok(ranked.length >= 3);
  assert.equal(ranked[0].title, "Tomato egg rice bowl");
  assert.ok(ranked[0].urgentMatches.some((ingredient) => ingredient.label === "tomatoes"));
  assert.ok(ranked[0].urgentMatches.some((ingredient) => ingredient.label === "rice"));
  assert.equal(ranked[0].matched.length, 3);
});

test("Chinese ingredient names match meal ideas without changing saved pantry text", () => {
  const pantry = [
    { id: "a", name: "番茄", category: "produce", dueDate: "2026-12-21" },
    { id: "b", name: "鸡蛋", category: "protein", dueDate: "2026-12-22" },
    { id: "c", name: "熟米饭", category: "pantry", dueDate: "2026-12-20" },
    { id: "d", name: "菠菜", category: "produce", dueDate: "2026-12-25" },
  ];
  const ranked = suggestMeals(pantry, MEALS, TODAY);
  assert.ok(ranked.some((meal) => meal.id === "tomato-rice-bowl"));
  assert.ok(ranked.some((meal) => meal.id === "green-omelette"));
  assert.equal(pantry[0].name, "番茄");
});

test("backup parser refuses wrong shapes and safely normalizes imported names", () => {
  assert.throws(() => parseBackup('{"nope":[]}'), /not a FridgeFlow pantry backup/i);
  const items = parseBackup({ app: "anything", items: [{ name: "<img src=x onerror=1>", category: "other", dueDate: "" }] }, () => "backup-1");
  assert.equal(items[0].name, "<img src=x onerror=1>");
  assert.equal(items[0].id, "backup-1");
});
