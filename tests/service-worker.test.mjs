import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const ROOT = new URL("../", import.meta.url);
const SCOPE = "https://example.test/fridgeflow/";
const read = (path) => readFile(new URL(path, ROOT), "utf8");
const worker = await read("service-worker.js");

// Run the actual event handlers without installing a browser or mocking the app.
function createWorker({ failInstall = false, hit = true } = {}) {
  const handlers = {};
  const calls = [];
  const files = [];
  const self = {
    registration: { scope: SCOPE },
    addEventListener(name, handler) { handlers[name] = handler; },
    skipWaiting() { calls.push("skipWaiting"); },
    clients: { claim() { calls.push("claim"); } },
  };
  const caches = {
    async open(name) {
      calls.push(["open", name]);
      return {
        async addAll(requests) {
          files.push(...requests);
          if (failInstall) throw new Error("Missing shell asset");
          calls.push("cached");
        },
      };
    },
    async delete(name) { calls.push(["delete", name]); },
    async match(url, options) {
      calls.push(["match", url, options.cacheName]);
      return hit ? "cached" : undefined;
    },
  };
  runInNewContext(worker, { self, caches, URL, Request, fetch: async (req) => req.url });
  function dispatch(type, request) {
    let result;
    const capture = (promise) => { result = promise; };
    handlers[type]({ request, waitUntil: capture, respondWith: capture });
    return result;
  }
  return { calls, files, dispatch };
}

test("install refreshes each local shell asset, including the worker, before takeover", async () => {
  const { calls, files, dispatch } = createWorker();
  await dispatch("install");
  assert.deepEqual(calls, [["open", "fridgeflow-v2"], "cached", "skipWaiting"]);
  const paths = files.map((request) => {
    assert.equal(request.cache, "reload");
    assert.ok(request.url.startsWith(SCOPE));
    return request.url.slice(SCOPE.length);
  });
  assert.equal(new Set(paths).size, paths.length);
  for (const path of paths) await read(path || "index.html");

  const html = await read("index.html");
  const app = await read("src/app.js");
  const dependencies = ["", "index.html", "service-worker.js"];
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"#?]+)"/g)) {
    dependencies.push(new URL(ref, SCOPE).href.slice(SCOPE.length));
  }
  for (const [, ref] of app.matchAll(/from "(\.[^"]+)"/g)) {
    dependencies.push(new URL(ref, SCOPE + "src/app.js").href.slice(SCOPE.length));
  }
  for (const path of dependencies) assert.ok(paths.includes(path), "Missing shell entry: " + path);
});

test("incomplete installs reject without taking over or clearing the old cache", async () => {
  const { calls, dispatch } = createWorker({ failInstall: true });
  await assert.rejects(dispatch("install"), /Missing shell asset/);
  assert.deepEqual(calls, [["open", "fridgeflow-v2"]]);
});

test("activation retires only FridgeFlow v1 and then claims open pages", async () => {
  const { calls, dispatch } = createWorker();
  await dispatch("activate");
  assert.deepEqual(calls, [["delete", "fridgeflow-v1"], "claim"]);
});

test("offline visits use only the current cache, including links with a query", async () => {
  const { calls, dispatch } = createWorker();
  const visit = { method: "GET", mode: "navigate", url: SCOPE + "?from=home" };
  assert.equal(await dispatch("fetch", visit), "cached");
  assert.deepEqual(calls, [["match", SCOPE, "fridgeflow-v2"]]);
  const miss = createWorker({ hit: false });
  assert.equal(await miss.dispatch("fetch", visit), visit.url);
});

test("non-shell requests pass through without caching other apps or private data", () => {
  const { calls, dispatch } = createWorker();
  for (const request of [
    { method: "POST", url: SCOPE },
    { method: "GET", url: SCOPE + "export.json" },
    { method: "GET", url: "https://example.test/other-app/" },
    { method: "GET", url: "https://elsewhere.test/fridgeflow/" },
  ]) assert.equal(dispatch("fetch", request), undefined);
  assert.deepEqual(calls, []);
});
