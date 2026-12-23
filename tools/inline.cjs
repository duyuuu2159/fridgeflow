"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");

function build() {
  const source = ["core.mjs", "data.mjs", "i18n.mjs", "app.js"].map(name => {
    const code = read("src/" + name)
      .replace(/^import\s*\{[^}]+\}\s*from "\.\/(?:core|data|i18n)\.mjs";\s*/gm, "")
      .replace(/^export (?=const |function )/gm, "");
    if (/^\s*(?:export|import)\b/m.test(code)) throw Error("Unsupported module syntax in " + name);
    return code;
  }).join("\n");
  const css = read("styles.css");
  if (/<\/style/i.test(css) || /<\/script/i.test(source)) throw Error("Cannot inline closing tag");
  const icon = "data:image/svg+xml;base64," + Buffer.from(read("assets/mark.svg")).toString("base64");
  const html = read("index.html").replaceAll("assets/mark.svg", icon)
    .replace(/<link rel="manifest" [^>]*>/, "")
    .replace('<link rel="stylesheet" href="styles.css">', () => "<style>\n" + css + "\n</style>")
    .replace('<script type="module" src="src/app.js"></script>', () =>
      "<!--\n" + read("LICENSE") + "\n-->\n<script type=\"module\">\n" + source + "\n</script>");
  if (/<(?:link|script|img)\b[^>]*(?:href|src)="(?!data:)/i.test(html)) throw Error("External asset remains");
  return html;
}
if (require.main === module) {
  const output = path.resolve(process.argv[2] || path.join(root, "dist", "fridgeflow.html"));
  if (process.argv.length > 3 || !/\.html$/i.test(output)) throw Error("Usage: node tools/inline.cjs [new.html]");
  const html = build();
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, html, { flag: "wx" });
  console.log(output, Buffer.byteLength(html), "bytes");
}
module.exports = { build };
