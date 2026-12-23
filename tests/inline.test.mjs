import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tool from "../tools/inline.cjs";

test("standalone HTML keeps both dictionaries, mark and license with no imports", () => {
  const html = tool.build();
  assert.match(html, /data:image\/svg\+xml;base64,/);
  assert.match(html, /MIT License/);
  assert.match(html, /优先使用/);
  assert.match(html, /USE FIRST/);
  assert.doesNotMatch(html, /^(?:import|export)\s/m);
  assert.doesNotMatch(html, /<link rel="manifest"|src="src\/|href="styles\.css"/);
  assert.equal(html, tool.build());
});
test("builder rejects non-HTML and refuses to overwrite a page", () => {
  const index = fileURLToPath(new URL("../index.html", import.meta.url));
  const cli = fileURLToPath(new URL("../tools/inline.cjs", import.meta.url));
  const before = readFileSync(index);
  assert.match(spawnSync(process.execPath, [cli, "bad.js"], {encoding:"utf8"}).stderr, /Usage:/);
  assert.match(spawnSync(process.execPath, [cli, index], {encoding:"utf8"}).stderr, /EEXIST/);
  assert.deepEqual(readFileSync(index), before);
});
