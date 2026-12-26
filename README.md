> **Development has moved.** [Open the maintained project](https://github.com/duyuuu2159/duyu-offline/tree/main/apps/fridgeflow). This repository preserves the original versions and history.

# FridgeFlow

[简体中文](README.zh-CN.md) · [English](README.md)

**A tiny pantry-sort puzzle that turns food dates into a practical “use first” list.**

FridgeFlow is a static, offline-first web app for making the next meal easier. Add a few foods and their package dates, sort the shuffled cards into simple time windows, then get a prioritized list and quick meal ideas based on ingredients already at home.

## Why this game

Sort-puzzle mechanics are quick to understand and work well in short sessions. FridgeFlow points that satisfying little loop at a real household task: remember what is on the shelf and decide what to use first. It is not a food-safety checker, nutrition tool, or recipe authority.

## Run it

Run `node tools/inline.cjs` to build a standalone `dist/fridgeflow.html`, or pass a new HTML path. The builder refuses to overwrite existing files. Append `?lang=zh-CN` or `?lang=en` to select a temporary language. Export your pantry as JSON before moving the page: data is not bundled. Blocked clipboard access opens a selected, read-only text view for both priority lists and meal ideas.

No install, account, API key, build step, or third-party runtime dependency is required.

```sh
python -m http.server 4173
```

Open `http://localhost:4173`. A local HTTP server is needed for the service worker; the rest of the app can also be opened as a static page without offline caching.

The interface follows the browser language (Simplified Chinese or English); use the top-right button to switch at any time. This local preference is not included in pantry backups.

## Play

1. Try the included sample shelf or add your own foods and dates.
2. Select a food card, then choose **Use first**, **This week**, **Later**, or **Check date**. Drag-and-drop is optional; the buttons are keyboard- and touch-friendly.
3. Review the sorted list, browse meal ideas that match your pantry, and mark foods used as you go.
4. Export a JSON backup whenever you want. Data stays in this browser unless you explicitly export it.

The date buckets are reminders, not safety verdicts. Follow product labels and trusted local food-safety guidance; when in doubt, do not rely on this app to decide whether something is safe to eat.

## Privacy and design

- Local-first: pantry data is stored in `localStorage` on this device.
- The language preference stays on this device and does not change pantry names or backup format.
- Offline after the first successful load, using a small same-origin service worker cache.
- No analytics, login, network requests to third parties, tracking pixels, or remote fonts.
- Import/export is user-initiated JSON; the app never uploads it.
- UI copy and meal templates are included in the repository and can be inspected.

## Development

```sh
npm test
```

Tests use Node's built-in test runner and do not require installing packages.

## Limitations

- Meal ideas are lightweight inspiration, not validated recipes; use a trusted recipe for exact quantities, preparation, and cooking guidance.
- Ingredient matching is intentionally simple and may miss synonyms or branded products.
- Dates and reminders are entered by the user; FridgeFlow does not scan labels or inspect food.

## License

MIT. See [LICENSE](LICENSE).
