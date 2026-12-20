# FridgeFlow

**A tiny pantry-sort puzzle that turns food dates into a practical “use first” list.**

FridgeFlow is a static, offline-first web app for making the next meal easier. Add a few foods and their package dates, sort the shuffled cards into simple time windows, then get a prioritized list and quick meal ideas based on ingredients already at home.

## Why this game

Sort-puzzle mechanics are quick to understand and work well in short sessions. FridgeFlow points that satisfying little loop at a real household task: remember what is on the shelf and decide what to use first. It is not a food-safety checker, nutrition tool, or recipe authority.

## Run it

No install, account, API key, build step, or third-party runtime dependency is required.

```sh
python -m http.server 4173
```

Open `http://localhost:4173` in the same browser and port each time. Use localhost or HTTPS rather than opening the HTML file directly. Load the app online once before going offline.

## Play

1. Try the included sample shelf or add your own foods and dates.
2. Select a food card, then choose **Use first**, **This week**, **Later**, or **Check date**. Drag-and-drop is optional; the buttons are keyboard- and touch-friendly.
3. Review the sorted list, browse meal ideas that match your pantry, and mark foods used as you go.
4. Export a JSON backup whenever you want. Data stays in this browser unless you explicitly export it.

The date buckets are reminders, not safety verdicts. Follow product labels and trusted local food-safety guidance; when in doubt, do not rely on this app to decide whether something is safe to eat.

## Backups and offline updates

If you see **Changes not saved**, select **Save backup** before closing or reloading the tab. The JSON file includes your in-memory edits. Once storage works again, use **Restore backup** to load it; restoring replaces the current list. Exporting alone does not save to browser storage.

To update, open the app online, let the new version install, then reopen it. The offline cache holds the app files, not your food list. Keep the same browser profile and site address; clearing site data also removes the local pantry.

## Privacy and design

- Local-first: pantry data is stored in `localStorage` on this device.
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

- A shelf can hold up to 500 foods. A larger backup is rejected without replacing the current shelf.
- Meal ideas are lightweight inspiration, not validated recipes; use a trusted recipe for exact quantities, preparation, and cooking guidance.
- Ingredient matching is intentionally simple and may miss synonyms or branded products.
- Dates and reminders are entered by the user; FridgeFlow does not scan labels or inspect food.

## License

MIT. See [LICENSE](LICENSE).
