# FridgeFlow design brief

## Product type

Offline-first casual utility game. The recognizable core loop is a short, tactile sorting puzzle; the result is a usable kitchen planning aid rather than a score-only ending.

## Audience and promise

People who want to use existing groceries before planning another shop. In two minutes, organize a small shelf by entered dates and leave with a clear first-to-use list.

## Loop

**Shuffle → read date clue → place food card → receive a gentle correction or a satisfying snap → see priorities → pick an easy meal idea → mark used.**

## Visual direction

Warm paper, deep herb green, citrus yellow and tomato coral. Large ingredient cards with clear date labels; three broad sorting lanes; deliberate, quiet motion. Food symbols are native emoji and labels rather than downloaded stock art, keeping the prototype tiny, private, and offline. No remote fonts or image service.

## Trust boundaries

- The player supplies names and dates; the app does not scan, verify, or infer food condition.
- “Check date” is a prompt to review the package, not an automatic expired/safe verdict.
- Suggestions rank only the small included meal templates; they are not validated recipes.
- All pantry data stays in browser storage unless the user chooses JSON export.

## Acceptance checks

- A first-time visitor can complete a sample sort without creating an account.
- A user can add, edit, mark-used, export, and restore pantry entries.
- A wrong placement explains the expected date bucket without losing the selected card.
- Meal ideas use ingredient matches and surface what is missing.
- The app renders and remains operable at desktop and 390px mobile widths.
