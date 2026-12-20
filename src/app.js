import {
  BUCKETS, CATEGORIES, MAX_SHELF_ITEMS, bucketForItem, evaluatePlacement, formatRelativeDate,
  normalizeItems, parseBackup, sortByUrgency, suggestMeals, writeJsonSafely,
} from "./core.mjs";
import { MEALS, makeDemoItems } from "./data.mjs";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const STORAGE_KEY = "fridgeflow:pocket-shelf:v1";
const todayISO = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const createId = () => globalThis.crypto?.randomUUID?.() ?? `food-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const iconFor = (item) => CATEGORIES[item.category]?.emoji ?? CATEGORIES.other.emoji;

function readShelf() {
  const sample = (storageState) => ({ items: normalizeItems(makeDemoItems(), createId), isDemo: true, storageState });
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return sample("sample");
    const saved = JSON.parse(raw);
    return { items: parseBackup(saved, createId), isDemo: Boolean(saved.isDemo), storageState: "saved" };
  } catch {
    // Never let edits to fallback samples overwrite an unreadable pantry.
    return { ...sample("unavailable"), writeBlocked: true };
  }
}

const initial = readShelf();
const state = {
  ...initial,
  selectedId: null,
  order: [],
  placements: new Map(),
  attempts: 0,
  correct: 0,
  message: "Pick a food card to begin.",
  messageState: "",
  activeView: "play",
  editingId: null,
};

// Storage status must survive sorting, view changes and backup downloads.
function renderStorageStatus() {
  const { storageState, isDemo } = state;
  const failed = storageState === "error";
  const unavailable = storageState === "unavailable";
  const status = $("#storage-status");
  const caption = $("#shelf-caption");
  status.dataset.state = caption.dataset.state = failed || unavailable ? "error" : storageState;
  $("#storage-status-label").textContent = {
    sample: "Sample shelf",
    saved: "Saved on this device",
    unavailable: "Shelf unavailable",
    error: "Backup recommended",
  }[storageState];
  const text = failed ? "Changes not saved on this device."
    : unavailable ? "Could not read your shelf. Showing sample foods."
    : isDemo ? "Sample shelf · replace it with yours anytime."
    : "Your shelf is saved locally on this device.";
  if (caption.textContent !== text) caption.textContent = text;
  $("#shelf-backup").hidden = !failed;
}

function saveShelf() {
  try {
    if (!state.writeBlocked && writeJsonSafely(localStorage, STORAGE_KEY, { items: state.items, isDemo: state.isDemo })) {
      state.storageState = "saved";
      return true;
    }
  } catch {
    // Accessing localStorage itself can throw in a restricted browser context.
  }
  state.storageState = "error";
  state.message = "Use Save backup before closing this tab to keep your changes.";
  state.messageState = "error";
  return false;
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
  state.message = state.items.length ? "Pick a food card to begin." : "Add a few foods in My pantry to start a sort.";
  state.messageState = "";
}

function setMessage(message, type = "") {
  state.message = message;
  state.messageState = type;
  const feedback = $("#game-feedback");
  feedback.textContent = message;
  feedback.dataset.state = type;
  syncGlobalFeedback();
}

function syncGlobalFeedback() {
  const notice = $("#global-feedback");
  if (!notice) return;
  const visible = state.messageState === "error" && state.activeView !== "play";
  notice.hidden = !visible;
  notice.textContent = visible ? state.message : "";
}

function renderCard(item) {
  const selected = state.selectedId === item.id;
  return `<button class="food-card" type="button" draggable="true" data-card-id="${escapeHtml(item.id)}" aria-pressed="${selected}" aria-label="${escapeHtml(item.name)}, ${escapeHtml(formatRelativeDate(item.dueDate, todayISO()))}${selected ? ", selected" : ""}">
    <span class="food-icon" aria-hidden="true">${iconFor(item)}</span>
    <span class="food-copy"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(formatRelativeDate(item.dueDate, todayISO()))}</small></span>
    <span class="grip" aria-hidden="true">⠿</span>
  </button>`;
}

function renderLaneItem(item) {
  return `<div class="lane-item"><span aria-hidden="true">${iconFor(item)}</span><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(formatRelativeDate(item.dueDate, todayISO()))}</span></div>`;
}

function renderBoard() {
  const today = todayISO();
  const queue = state.order.map((id) => state.items.find((item) => item.id === id)).filter((item) => item && !state.placements.has(item.id));
  $("#card-queue").innerHTML = queue.length
    ? queue.map(renderCard).join("")
    : state.items.length
      ? `<div class="empty-queue"><strong>Shelf cleared.</strong> Everything found its lane. Your quick plan is ready below.</div>`
      : `<div class="empty-queue"><strong>A fresh shelf.</strong> Add three foods in My pantry, then come back to sort them.</div>`;
  $("#queue-badge").textContent = `${queue.length} card${queue.length === 1 ? "" : "s"}`;
  $("#round-count").textContent = `${state.placements.size} / ${state.items.length} sorted`;
  $("#pantry-count").textContent = `${state.items.length} food${state.items.length === 1 ? "" : "s"}`;
  renderStorageStatus();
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
    const firstNames = first.length ? first.map((item) => item.name).join(", ") : "nothing is in the first two-day window";
    const note = review.length ? ` Check ${review.map((item) => item.name).join(", ")} against the package label.` : "";
    result.innerHTML = `<h3>Nice sort. Start with ${escapeHtml(firstNames)}.</h3><p>${state.correct} correct placements across ${state.attempts} tries.${escapeHtml(note)} Meal cards are ideas only; use a trusted recipe for exact prep.</p><button class="primary-button" type="button" data-view="meals">Find a quick idea</button><button class="outline-button" type="button" data-action="copy-priorities">Copy use-first list</button>`;
  }
}

function renderPantry() {
  const host = $("#pantry-list");
  if (!state.items.length) {
    host.innerHTML = `<div class="empty-panel">Your shelf is empty. Add a food above, or load the sample shelf to try a round.</div>`;
    return;
  }
  host.innerHTML = state.items.map((item) => `<article class="pantry-row">
    <span class="food-icon" aria-hidden="true">${iconFor(item)}</span>
    <div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(CATEGORIES[item.category]?.label ?? "Other")} · ${escapeHtml(formatRelativeDate(item.dueDate, todayISO()))}</small></div>
    <button class="outline-button" type="button" data-edit-id="${escapeHtml(item.id)}">Edit</button>
    <button class="outline-button" type="button" data-use-id="${escapeHtml(item.id)}">Mark used</button>
  </article>`).join("");
}

function renderMeals() {
  const host = $("#meal-list");
  const ranked = suggestMeals(state.items, MEALS, todayISO());
  if (!ranked.length) {
    host.innerHTML = `<div class="empty-panel">Add a couple of foods in My pantry to see meal ideas that match.</div>`;
    return;
  }
  host.innerHTML = ranked.slice(0, 6).map((meal) => {
    const matched = meal.matched.map((part) => part.label).join(", ");
    const missing = meal.missing.length ? `Could use: ${meal.missing.map((part) => part.label).join(", ")}.` : "Everything listed is in your pantry.";
    return `<article class="meal-card">
      <div class="meal-top"><span class="meal-emoji" aria-hidden="true">${meal.emoji}</span><span class="meal-time">about ${meal.time} min</span></div>
      <h3>${escapeHtml(meal.title)}</h3><p>${escapeHtml(meal.steps)}</p>
      <div class="meal-match">Pantry matches: ${escapeHtml(matched)}</div><p class="meal-needs">${escapeHtml(missing)}</p>
      <button class="text-button" type="button" data-copy-meal="${escapeHtml(meal.id)}">Copy idea ↗</button>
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
  syncGlobalFeedback();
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
    setMessage(`Not quite — this date belongs in “${result.bucket.label}”. Try another lane.`, "error");
    renderBoard();
    return;
  }
  state.placements.set(id, bucketId);
  state.correct += 1;
  state.selectedId = null;
  setMessage(`${item.name} found its lane. Nice sorting.`, "success");
  renderBoard();
}

function resetForm() {
  const form = $("#food-form");
  form.reset();
  state.editingId = null;
  $(".form-submit").textContent = "Add food";
  $(".cancel-edit").hidden = true;
  $("[name=" + '"dueDate"]', form).disabled = false;
}

async function copyText(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
    setMessage(successMessage, "success");
  } catch {
    setMessage("Clipboard access is unavailable here. Use Save backup or select the list manually.", "error");
  }
}

function priorityText() {
  const today = todayISO();
  const first = sortByUrgency(state.items, today).filter((item) => bucketForItem(item, today) === "first");
  const review = sortByUrgency(state.items, today).filter((item) => bucketForItem(item, today) === "review");
  const lines = ["FRIDGEFLOW · USE FIRST", ...(first.length ? first.map((item) => `• ${item.name} — ${formatRelativeDate(item.dueDate, today)}`) : ["• No foods in the next two-day window."])];
  if (review.length) lines.push("", "CHECK PACKAGE DATE", ...review.map((item) => `• ${item.name} — ${formatRelativeDate(item.dueDate, today)}`));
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
  setMessage("Backup downloaded. It stays on this device unless you share it.", "success");
}

function editItem(id) {
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return;
  state.editingId = id;
  const form = $("#food-form");
  form.elements.name.value = item.name;
  form.elements.category.value = item.category;
  form.elements.dueDate.value = item.dueDate;
  form.elements.noDate.checked = !item.dueDate;
  form.elements.dueDate.disabled = !item.dueDate;
  $(".form-submit").textContent = "Save changes";
  $(".cancel-edit").hidden = false;
  form.elements.name.focus();
}

document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) { switchView(viewButton.dataset.view); return; }
  const card = event.target.closest("[data-card-id]");
  if (card) {
    state.selectedId = state.selectedId === card.dataset.cardId ? null : card.dataset.cardId;
    state.message = state.selectedId ? `Selected ${state.items.find((item) => item.id === state.selectedId)?.name}. Now choose a lane.` : "Pick a food card to begin.";
    state.messageState = "";
    renderBoard();
    return;
  }
  const lane = event.target.closest("[data-bucket]");
  if (lane) {
    if (!state.selectedId) { setMessage("Choose a food card first, then tap its lane."); return; }
    placeItem(state.selectedId, lane.dataset.bucket);
    return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "shuffle") { resetRound(true); setMessage("Cards shuffled. Find the first food’s date clue."); render(); }
  if (action === "reset") { resetRound(false); render(); }
  if (action === "sample") {
    if (!state.isDemo && state.items.length && !window.confirm("Replace your current pantry list with the sample shelf? Export a backup first if you want to keep it.")) return;
    state.items = normalizeItems(makeDemoItems(), createId); state.isDemo = true; resetRound(true);
    const saved = saveShelf(); render();
    if (saved) setMessage("Sample shelf loaded. Sort it or swap in your own foods.");
  }
  if (action === "export") downloadBackup();
  if (action === "copy-priorities") copyText(priorityText(), "Use-first list copied.");
  if (action === "cancel-edit") resetForm();
  const useId = event.target.closest("[data-use-id]")?.dataset.useId;
  if (useId) {
    const item = state.items.find((entry) => entry.id === useId);
    state.items = state.items.filter((entry) => entry.id !== useId); state.isDemo = false; resetRound();
    const saved = saveShelf(); render();
    if (saved) setMessage(`${item?.name ?? "Food"} marked as used and removed from your shelf.`, "success");
  }
  const editId = event.target.closest("[data-edit-id]")?.dataset.editId;
  if (editId) editItem(editId);
  const recipeId = event.target.closest("[data-copy-meal]")?.dataset.copyMeal;
  if (recipeId) {
    const meal = MEALS.find((entry) => entry.id === recipeId);
    if (meal) copyText(`${meal.title}\nAbout ${meal.time} minutes\n${meal.steps}`, `${meal.title} copied.`);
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
  if (!name) { form.elements.name.focus(); return; }
  if (!state.editingId && state.items.length >= MAX_SHELF_ITEMS) {
    setMessage("This shelf holds " + MAX_SHELF_ITEMS + " foods. Mark a food used before adding another.", "error");
    return;
  }
  const entry = { id: state.editingId ?? createId(), name, category: form.elements.category.value, dueDate: form.elements.noDate.checked ? "" : form.elements.dueDate.value };
  const item = normalizeItems([entry], createId)[0];
  if (!item) { setMessage("Add a name for this food.", "error"); return; }
  if (state.editingId) state.items = state.items.map((existing) => existing.id === state.editingId ? item : existing);
  else state.items = [...state.items, item];
  state.isDemo = false; resetForm(); resetRound(true);
  const saved = saveShelf(); render();
  if (saved) setMessage(`${item.name} saved to your local pantry.`, "success");
});

$("#backup-file").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const items = parseBackup(await file.text(), createId);
    if (state.writeBlocked && !window.confirm("Your saved shelf could not be read. Replace it with this backup?")) return;
    state.writeBlocked = false;
    state.items = items; state.isDemo = false; resetRound(true);
    const saved = saveShelf(); render();
    if (saved) setMessage(`Restored ${items.length} pantry item${items.length === 1 ? "" : "s"} from the selected backup.`, "success");
  } catch (error) {
    setMessage(error instanceof Error ? error.message : "Could not read that backup.", "error");
  } finally { event.target.value = ""; }
});

resetRound(true);
render();
if ("serviceWorker" in navigator && ["http:", "https:"].includes(location.protocol)) {
  navigator.serviceWorker.register("./service-worker.js").catch(() => { /* The game remains usable without offline caching. */ });
}
