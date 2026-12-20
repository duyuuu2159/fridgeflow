const DAY_MS = 86_400_000;
export const MAX_SHELF_ITEMS = 500;

export const BUCKETS = Object.freeze([
  Object.freeze({ id: "first", label: "Use first", hint: "Today–2 days", color: "lime" }),
  Object.freeze({ id: "week", label: "This week", hint: "3–6 days", color: "sky" }),
  Object.freeze({ id: "later", label: "Later", hint: "7+ days or no date", color: "peach" }),
  Object.freeze({ id: "review", label: "Check date", hint: "Past date — check the label", color: "lilac" }),
]);

export const CATEGORIES = Object.freeze({
  produce: Object.freeze({ label: "Produce", emoji: "🥬" }),
  dairy: Object.freeze({ label: "Dairy", emoji: "🥛" }),
  protein: Object.freeze({ label: "Protein", emoji: "🥚" }),
  bakery: Object.freeze({ label: "Bakery", emoji: "🍞" }),
  pantry: Object.freeze({ label: "Pantry", emoji: "🫙" }),
  other: Object.freeze({ label: "Other", emoji: "🍋" }),
});

const SAFE_ID = /^[\w-]{1,80}$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function dayNumber(value) {
  if (typeof value !== "string") return null;
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const stamp = Date.UTC(year, month - 1, day);
  const date = new Date(stamp);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return Math.floor(stamp / DAY_MS);
}

export function isIsoDate(value) {
  return value === "" || dayNumber(value) !== null;
}

export function daysUntil(dueDate, today) {
  if (!dueDate) return null;
  const due = dayNumber(dueDate);
  const current = dayNumber(today);
  if (due === null || current === null) return null;
  return due - current;
}

export function bucketForDays(days) {
  if (days === null) return "later";
  if (days < 0) return "review";
  if (days <= 2) return "first";
  if (days <= 6) return "week";
  return "later";
}

export function bucketForItem(item, today) {
  return bucketForDays(daysUntil(item?.dueDate ?? "", today));
}

export function bucketById(id) {
  return BUCKETS.find((bucket) => bucket.id === id) ?? null;
}

export function evaluatePlacement(item, chosenBucket, today) {
  const expectedBucket = bucketForItem(item, today);
  return Object.freeze({
    correct: chosenBucket === expectedBucket,
    expectedBucket,
    bucket: bucketById(expectedBucket),
  });
}

export function normalizeItem(raw, createId = () => "imported-item") {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const name = typeof raw.name === "string" ? raw.name.trim().replace(/\s+/g, " ").slice(0, 48) : "";
  if (!name) return null;
  const dueDate = typeof raw.dueDate === "string" && isIsoDate(raw.dueDate) ? raw.dueDate : "";
  const category = Object.hasOwn(CATEGORIES, raw.category) ? raw.category : "other";
  const id = typeof raw.id === "string" && SAFE_ID.test(raw.id) ? raw.id : createId();
  return Object.freeze({ id, name, dueDate, category });
}

export function normalizeItems(rawItems, createId = (() => {
  let next = 0;
  return () => `imported-${++next}`;
})()) {
  if (!Array.isArray(rawItems)) return [];
  const ids = new Set();
  const normalized = [];
  for (const raw of rawItems.slice(0, MAX_SHELF_ITEMS)) {
    const item = normalizeItem(raw, createId);
    if (!item) continue;
    let id = item.id;
    while (ids.has(id)) id = createId();
    ids.add(id);
    normalized.push(Object.freeze({ ...item, id }));
  }
  return normalized;
}

export function sortByUrgency(items, today) {
  return [...items].sort((a, b) => {
    const da = daysUntil(a.dueDate, today);
    const db = daysUntil(b.dueDate, today);
    if (da === null) return db === null ? a.name.localeCompare(b.name) : 1;
    if (db === null) return -1;
    return da - db || a.name.localeCompare(b.name);
  });
}

function normalizeWords(value) {
  return String(value ?? "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function itemMatches(itemName, ingredient) {
  const item = ` ${normalizeWords(itemName)} `;
  return ingredient.aliases.some((alias) => item.includes(` ${normalizeWords(alias)} `));
}

export function suggestMeals(items, recipes, today) {
  const sorted = sortByUrgency(items, today);
  const ranked = recipes.map((recipe) => {
    const matched = recipe.ingredients.filter((ingredient) => sorted.some((item) => itemMatches(item.name, ingredient)));
    const missing = recipe.ingredients.filter((ingredient) => !matched.includes(ingredient));
    const urgentMatches = matched.filter((ingredient) => sorted.some((item) =>
      itemMatches(item.name, ingredient) && daysUntil(item.dueDate, today) !== null && daysUntil(item.dueDate, today) >= 0 && daysUntil(item.dueDate, today) <= 2,
    ));
    const score = matched.length * 2 + urgentMatches.length * 4 - Math.max(0, missing.length - 1);
    return Object.freeze({
      ...recipe,
      matched,
      missing,
      urgentMatches,
      score,
      ready: missing.length === 0,
    });
  });
  return ranked
    .filter((recipe) => recipe.matched.length >= 2)
    .sort((a, b) => b.score - a.score || a.missing.length - b.missing.length || a.title.localeCompare(b.title));
}

export function formatRelativeDate(dueDate, today, locale = "en-US") {
  const days = daysUntil(dueDate, today);
  if (days === null) return "No date entered";
  const dateLabel = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(dayNumber(dueDate) * DAY_MS));
  if (days < 0) return `Date set ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago · ${dateLabel}`;
  if (days === 0) return `Today · ${dateLabel}`;
  if (days === 1) return `Tomorrow · ${dateLabel}`;
  return `In ${days} days · ${dateLabel}`;
}

export function formatBackup(items) {
  return JSON.stringify({ app: "FridgeFlow", version: 1, exportedAt: new Date().toISOString(), items }, null, 2);
}

export function writeJsonSafely(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function parseBackup(json, createId) {
  const data = typeof json === "string" ? JSON.parse(json) : json;
  if (!data || typeof data !== "object" || !Array.isArray(data.items)) {
    throw new TypeError("This file is not a FridgeFlow pantry backup.");
  }
  if (data.items.length > MAX_SHELF_ITEMS) {
    throw new RangeError("This shelf has more than " + MAX_SHELF_ITEMS + " foods. No items were imported.");
  }
  const items = normalizeItems(data.items, createId);
  if (data.items.length > 0 && items.length === 0) throw new TypeError("No usable pantry entries were found in this backup.");
  return items;
}
