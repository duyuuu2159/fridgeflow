import {
  BUCKETS, CATEGORIES, bucketForItem, evaluatePlacement, formatRelativeDate,
  normalizeItems, parseBackup, sortByUrgency, suggestMeals,
} from "./core.mjs";
import { MEALS, makeDemoItems } from "./data.mjs";
import { MEAL_KEYS, localizedDateLocale, translate } from "./i18n.mjs";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const STORAGE_KEY = "fridgeflow:pocket-shelf:v1";
const LANGUAGE_KEY = "fridgeflow:language:v1";
function readLanguage() {
  const linked = new URLSearchParams(location.search).get("lang")?.toLowerCase();
  if (["zh", "zh-cn", "zh-hans"].includes(linked)) return "zh";
  if (linked === "en") return "en";
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === "en" || saved === "zh") return saved;
  } catch { /* Language preference is optional; the pantry still works. */ }
  return navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
}
let lang = readLanguage();
const t = (key, values) => translate(key, lang, values);
const dateText = (dueDate, today) => formatRelativeDate(dueDate, today, localizedDateLocale(lang));
const todayISO = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const createId = () => globalThis.crypto?.randomUUID?.() ?? `food-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const iconFor = (item) => CATEGORIES[item.category]?.emoji ?? CATEGORIES.other.emoji;
const DEMO_NAME_KEYS = Object.freeze({
  "demo-tomato": "demoTomatoes", "demo-spinach": "demoSpinach", "demo-eggs": "demoEggs",
  "demo-yogurt": "demoYogurt", "demo-rice": "demoRice", "demo-carrots": "demoCarrots",
});
const DEMO_DEFAULT_NAMES = Object.freeze({
  "demo-tomato": "Tomatoes", "demo-spinach": "Spinach", "demo-eggs": "Eggs",
  "demo-yogurt": "Yogurt", "demo-rice": "Cooked rice", "demo-carrots": "Carrots",
});
const visibleName = (item) => lang === "zh" && DEMO_NAME_KEYS[item.id] && item.name === DEMO_DEFAULT_NAMES[item.id]
  ? t(DEMO_NAME_KEYS[item.id]) : item.name;
const visibleCategory = (category) => t(`category${category[0].toUpperCase()}${category.slice(1)}`);
const mealCopy = (meal) => {
  const keys = MEAL_KEYS[meal.id];
  return keys ? { title: t(keys[0]), steps: t(keys[1]) } : meal;
};
const ingredientCopy = (label) => {
  const key = ({
    bread: "ingredientBread", eggs: "ingredientEggs", tomatoes: "ingredientTomatoes", greens: "ingredientGreens",
    cheese: "ingredientCheese", "cooked rice": "ingredientRice", rice: "ingredientRice", vegetables: "ingredientVegetables",
    carrots: "ingredientCarrots", yogurt: "ingredientYogurt", "bread or grains": "ingredientBreadOrGrains",
  })[label.toLowerCase()];
  return key ? t(key) : label;
};

function localizeStatic() {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  $$('[data-i18n]').forEach((element) => { element.textContent = t(element.dataset.i18n); });
  $$('[data-i18n-aria]').forEach((element) => { element.setAttribute("aria-label", t(element.dataset.i18nAria)); });
  $$('[data-i18n-placeholder]').forEach((element) => { element.setAttribute("placeholder", t(element.dataset.i18nPlaceholder)); });
  $$('[data-i18n-content]').forEach((element) => { element.setAttribute("content", t(element.dataset.i18nContent)); });
  document.title = t("pageTitle");
}

function toggleLanguage() {
  lang = lang === "zh" ? "en" : "zh";
  try { localStorage.setItem(LANGUAGE_KEY, lang); } catch { /* The current session can still use the selected language. */ }
  state.message = t("pickFood");
  state.messageState = "";
  localizeStatic();
  render();
}

function readShelf() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { items: normalizeItems(makeDemoItems(), createId), isDemo: true };
    const saved = JSON.parse(raw);
    return { items: normalizeItems(saved.items, createId), isDemo: Boolean(saved.isDemo) };
  } catch {
    return { items: normalizeItems(makeDemoItems(), createId), isDemo: true };
  }
}

const initial = readShelf();
const state = {
  items: initial.items,
  isDemo: initial.isDemo,
  selectedId: null,
  order: [],
  placements: new Map(),
  attempts: 0,
  correct: 0,
  message: translate("pickFood", lang),
  messageState: "",
  activeView: "play",
  editingId: null,
};

function saveShelf() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: state.items, isDemo: state.isDemo }));
  } catch {
    state.message = t("localStorageError");
    state.messageState = "error";
  }
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function resetRound(shuffleCards = false) {
  state.selectedId = null;
  state.placements.clear();
  state.attempts = 0;
  state.correct = 0;
  state.order = shuffleCards ? shuffle(state.items.map((item) => item.id)) : state.items.map((item) => item.id);
  state.message = state.items.length ? t("pickFood") : t("emptyRound");
  state.messageState = "";
}

function setMessage(message, type = "") {
  state.message = message;
  state.messageState = type;
  const feedback = $("#game-feedback");
  feedback.textContent = message;
  feedback.dataset.state = type;
}

function renderCard(item) {
  const selected = state.selectedId === item.id;
  const name = visibleName(item);
  const date = dateText(item.dueDate, todayISO());
  return `<button class="food-card" type="button" draggable="true" data-card-id="${escapeHtml(item.id)}" aria-pressed="${selected}" aria-label="${escapeHtml(name)}, ${escapeHtml(date)}${selected ? `, ${escapeHtml(t("selected"))}` : ""}">
    <span class="food-icon" aria-hidden="true">${iconFor(item)}</span>
    <span class="food-copy"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(date)}</small></span>
    <span class="grip" aria-hidden="true">⠿</span>
  </button>`;
}

function renderLaneItem(item) {
  return `<div class="lane-item"><span aria-hidden="true">${iconFor(item)}</span><strong>${escapeHtml(visibleName(item))}</strong><span>${escapeHtml(dateText(item.dueDate, todayISO()))}</span></div>`;
}

function renderBoard() {
  const today = todayISO();
  const queue = state.order.map((id) => state.items.find((item) => item.id === id)).filter((item) => item && !state.placements.has(item.id));
  $("#card-queue").innerHTML = queue.length
    ? queue.map(renderCard).join("")
    : state.items.length
      ? `<div class="empty-queue"><strong>${t("clearedShelf")}</strong> ${t("quickPlanReady")}</div>`
      : `<div class="empty-queue"><strong>${t("freshShelf")}</strong> ${t("addThree")}</div>`;
  $("#queue-badge").textContent = `${queue.length} ${t(queue.length === 1 ? "card" : "cards")}`;
  $("#round-count").textContent = `${state.placements.size} / ${state.items.length} ${t("sorted")}`;
  $("#pantry-count").textContent = `${state.items.length} ${t(state.items.length === 1 ? "food" : "foods")}`;
  $("#shelf-caption").textContent = state.isDemo ? t("demoCaption") : t("localCaption");
  for (const bucket of BUCKETS) {
    const placed = state.items.filter((item) => state.placements.get(item.id) === bucket.id);
    $(`#count-${bucket.id}`).textContent = String(placed.length);
    $(`#lane-${bucket.id}`).innerHTML = placed.map(renderLaneItem).join("");
    $(`[data-bucket="${bucket.id}"]`).classList.toggle("is-ready", Boolean(state.selectedId));
  }
  const feedback = $("#game-feedback");
  feedback.textContent = state.message;
  feedback.dataset.state = state.messageState;
  const done = state.items.length > 0 && state.placements.size === state.items.length;
  const result = $("#round-result");
  result.hidden = !done;
  if (done) {
    const first = sortByUrgency(state.items, today).filter((item) => bucketForItem(item, today) === "first");
    const review = sortByUrgency(state.items, today).filter((item) => bucketForItem(item, today) === "review");
    const firstNames = first.length ? first.map(visibleName).join(lang === "zh" ? "、" : ", ") : t("noUrgentFoods");
    const reviewNames = review.map(visibleName).join(lang === "zh" ? "、" : ", ");
    const note = review.length ? ` ${t("reviewPackage", { items: reviewNames })}` : "";
    result.innerHTML = `<h3>${escapeHtml(t("resultLead", { items: firstNames }))}</h3><p>${escapeHtml(t("resultStats", { correct: state.correct, attempts: state.attempts }))}${escapeHtml(note)}${escapeHtml(t("resultCaution"))}</p><button class="primary-button" type="button" data-view="meals">${escapeHtml(t("findIdea"))}</button><button class="outline-button" type="button" data-action="copy-priorities">${escapeHtml(t("copyPriorities"))}</button>`;
  }
}

function renderPantry() {
  const host = $("#pantry-list");
  if (!state.items.length) {
    host.innerHTML = `<div class="empty-panel">${t("pantryEmpty")}</div>`;
    return;
  }
  host.innerHTML = state.items.map((item) => `<article class="pantry-row">
    <span class="food-icon" aria-hidden="true">${iconFor(item)}</span>
    <div><strong>${escapeHtml(visibleName(item))}</strong><small>${escapeHtml(visibleCategory(item.category))} · ${escapeHtml(dateText(item.dueDate, todayISO()))}</small></div>
    <button class="outline-button" type="button" data-edit-id="${escapeHtml(item.id)}">${escapeHtml(t("edit"))}</button>
    <button class="outline-button" type="button" data-use-id="${escapeHtml(item.id)}">${escapeHtml(t("markUsed"))}</button>
  </article>`).join("");
}

function renderMeals() {
  const host = $("#meal-list");
  const ranked = suggestMeals(state.items, MEALS, todayISO());
  if (!ranked.length) {
    host.innerHTML = `<div class="empty-panel">${t("mealsEmpty")}</div>`;
    return;
  }
  host.innerHTML = ranked.slice(0, 6).map((meal) => {
    const copy = mealCopy(meal);
    const matched = meal.matched.map((part) => ingredientCopy(part.label)).join(lang === "zh" ? "、" : ", ");
    const missing = meal.missing.length ? t("couldUse", { items: meal.missing.map((part) => ingredientCopy(part.label)).join(lang === "zh" ? "、" : ", ") }) : t("allIngredientsFound");
    return `<article class="meal-card">
      <div class="meal-top"><span class="meal-emoji" aria-hidden="true">${meal.emoji}</span><span class="meal-time">${escapeHtml(t("aboutMinutes", { minutes: meal.time }))}</span></div>
      <h3>${escapeHtml(copy.title)}</h3><p>${escapeHtml(copy.steps)}</p>
      <div class="meal-match">${escapeHtml(t("pantryMatches"))} ${escapeHtml(matched)}</div><p class="meal-needs">${escapeHtml(missing)}</p>
      <button class="text-button" type="button" data-copy-meal="${escapeHtml(meal.id)}">${escapeHtml(t("copyIdea"))}</button>
    </article>`;
  }).join("");
}

function render() {
  renderBoard();
  renderPantry();
  renderMeals();
  for (const view of ["play", "pantry", "meals"]) {
    $(`#panel-${view}`).hidden = state.activeView !== view;
    $(`[data-view="${view}"]`).setAttribute("aria-pressed", String(state.activeView === view));
  }
}

function switchView(view) {
  if (!["play", "pantry", "meals"].includes(view)) return;
  state.activeView = view;
  render();
  if (view === "pantry") $("#pantry-title").focus?.({ preventScroll: true });
}

function placeItem(id, bucketId) {
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return;
  const result = evaluatePlacement(item, bucketId, todayISO());
  state.attempts += 1;
  if (!result.correct) {
    const bucketKey = ({ first: "firstLane", week: "weekLane", later: "laterLane", review: "reviewLane" })[result.expectedBucket];
    setMessage(t("notQuite", { lane: t(bucketKey) }), "error");
    renderBoard();
    return;
  }
  state.placements.set(id, bucketId);
  state.correct += 1;
  state.selectedId = null;
  setMessage(t("itemFound", { item: visibleName(item) }), "success");
  renderBoard();
}

function resetForm() {
  const form = $("#food-form");
  form.reset();
  state.editingId = null;
  $(".form-submit").textContent = t("addFood");
  $(".cancel-edit").hidden = true;
  $("[name=" + '"dueDate"]', form).disabled = false;
}

const manualCopy = $("#manual-copy");
const copyField = $("#copy-text");
const copyStatus = $("#copy-status");
let copyTimer;
function selectCopy() {
  copyField.focus();
  copyField.select();
}
$("#copy-select").addEventListener("click", selectCopy);
function clearCopy() { copyField.value = ""; }
manualCopy.querySelector("form").addEventListener("submit", clearCopy);
manualCopy.addEventListener("cancel", clearCopy);
manualCopy.addEventListener("close", () => { if (!manualCopy.open) clearCopy(); });

async function copyText(text, successMessage) {
  clearTimeout(copyTimer);
  copyStatus.textContent = "";
  try {
    await navigator.clipboard.writeText(text);
    copyStatus.textContent = successMessage;
    copyTimer = setTimeout(() => { copyStatus.textContent = ""; }, 3000);
  } catch {
    copyField.value = text;
    if (!manualCopy.open) manualCopy.showModal();
    selectCopy();
  }
}

function priorityText() {
  const today = todayISO();
  const first = sortByUrgency(state.items, today).filter((item) => bucketForItem(item, today) === "first");
  const review = sortByUrgency(state.items, today).filter((item) => bucketForItem(item, today) === "review");
  const lines = [t("priorityHeader"), ...(first.length ? first.map((item) => `• ${visibleName(item)} — ${dateText(item.dueDate, today)}`) : [`• ${t("noPriority")}`])];
  if (review.length) lines.push("", t("checkPackageDate"), ...review.map((item) => `• ${visibleName(item)} — ${dateText(item.dueDate, today)}`));
  return lines.join("\n");
}

function downloadBackup() {
  const data = JSON.stringify({ app: "FridgeFlow", version: 1, exportedAt: new Date().toISOString(), items: state.items, isDemo: state.isDemo }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `fridgeflow-shelf-${todayISO()}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
  setMessage(t("backupDownloaded"), "success");
}

function editItem(id) {
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return;
  state.editingId = id;
  const form = $("#food-form");
  form.elements.name.value = visibleName(item);
  form.elements.category.value = item.category;
  form.elements.dueDate.value = item.dueDate;
  form.elements.noDate.checked = !item.dueDate;
  form.elements.dueDate.disabled = !item.dueDate;
  $(".form-submit").textContent = t("saveChanges");
  $(".cancel-edit").hidden = false;
  form.elements.name.focus();
}

$("#language-toggle").addEventListener("click", toggleLanguage);

document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) { switchView(viewButton.dataset.view); return; }
  const card = event.target.closest("[data-card-id]");
  if (card) {
    state.selectedId = state.selectedId === card.dataset.cardId ? null : card.dataset.cardId;
    state.message = state.selectedId
      ? t("itemSelected", { item: visibleName(state.items.find((item) => item.id === state.selectedId)) })
      : t("pickFood");
    state.messageState = "";
    renderBoard();
    return;
  }
  const lane = event.target.closest("[data-bucket]");
  if (lane) {
    if (!state.selectedId) { setMessage(t("chooseFoodFirst")); return; }
    placeItem(state.selectedId, lane.dataset.bucket);
    return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "shuffle") { resetRound(true); setMessage(t("shuffled")); render(); }
  if (action === "reset") { resetRound(false); render(); }
  if (action === "sample") {
    if (!state.isDemo && state.items.length && !window.confirm(t("replaceSampleConfirm"))) return;
    state.items = normalizeItems(makeDemoItems(), createId); state.isDemo = true; resetRound(true); saveShelf(); render(); setMessage(t("sampleLoaded"));
  }
  if (action === "export") downloadBackup();
  if (action === "copy-priorities") copyText(priorityText(), t("useFirstCopied"));
  if (action === "cancel-edit") resetForm();
  const useId = event.target.closest("[data-use-id]")?.dataset.useId;
  if (useId) {
    const item = state.items.find((entry) => entry.id === useId);
    state.items = state.items.filter((entry) => entry.id !== useId); state.isDemo = false; resetRound(); saveShelf(); render();
    setMessage(t("foodMarkedUsed", { item: item ? visibleName(item) : t("food") }), "success");
  }
  const editId = event.target.closest("[data-edit-id]")?.dataset.editId;
  if (editId) editItem(editId);
  const recipeId = event.target.closest("[data-copy-meal]")?.dataset.copyMeal;
  if (recipeId) {
    const meal = MEALS.find((entry) => entry.id === recipeId);
    if (meal) {
      const copy = mealCopy(meal);
      copyText(`${copy.title}\n${t("aboutMinutes", { minutes: meal.time })}\n${copy.steps}`, t("copiedIdea", { title: copy.title }));
    }
  }
});

document.addEventListener("dragstart", (event) => {
  const card = event.target.closest("[data-card-id]");
  if (!card || !event.dataTransfer) return;
  event.dataTransfer.setData("text/plain", card.dataset.cardId);
  event.dataTransfer.effectAllowed = "move";
});

document.addEventListener("dragover", (event) => {
  const lane = event.target.closest("[data-drop-lane]");
  if (!lane) return;
  event.preventDefault();
  lane.classList.add("is-hovered");
});

document.addEventListener("dragleave", (event) => {
  const lane = event.target.closest("[data-drop-lane]");
  if (lane && !lane.contains(event.relatedTarget)) lane.classList.remove("is-hovered");
});

document.addEventListener("drop", (event) => {
  const lane = event.target.closest("[data-drop-lane]");
  if (!lane) return;
  event.preventDefault();
  lane.classList.remove("is-hovered");
  const id = event.dataTransfer?.getData("text/plain");
  if (id) placeItem(id, lane.dataset.dropLane);
});

$("#food-form").addEventListener("change", (event) => {
  if (event.target.name === "noDate") $("[name=dueDate]").disabled = event.target.checked;
});

$("#food-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  if (!name) { setMessage(t("noName"), "error"); form.elements.name.focus(); return; }
  const entry = { id: state.editingId ?? createId(), name, category: form.elements.category.value, dueDate: form.elements.noDate.checked ? "" : form.elements.dueDate.value };
  const item = normalizeItems([entry], createId)[0];
  if (!item) { setMessage(t("noName"), "error"); return; }
  if (state.editingId) state.items = state.items.map((existing) => existing.id === state.editingId ? item : existing);
  else state.items = [...state.items, item];
  state.isDemo = false; resetForm(); resetRound(true); saveShelf(); render();
  setMessage(t("savedItem", { item: visibleName(item) }), "success");
});

$("#backup-file").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const items = parseBackup(await file.text(), createId);
    state.items = items; state.isDemo = false; resetRound(true); saveShelf(); render();
    setMessage(items.length === 1 ? t("restoredOne") : t("restoredMany", { count: items.length }), "success");
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    setMessage(message.includes("No usable pantry entries") ? t("backupNoItems") : message.includes("not a FridgeFlow pantry backup") ? t("backupWrongFormat") : t("cannotReadBackup"), "error");
  } finally { event.target.value = ""; }
});

localizeStatic();
resetRound(true);
render();
if ("serviceWorker" in navigator && ["http:", "https:"].includes(location.protocol)) {
  navigator.serviceWorker.register("./service-worker.js").catch(() => { /* The game remains usable without offline caching. */ });
}
