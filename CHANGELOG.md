# Changelog

## 0.1.2 — 2026-12-20

- Refresh the offline shell (including the worker) from the network on upgrade. Retire only the v1 cache after a complete install, leaving other apps and pantry data alone.
- Keep unsaved changes visible on small screens with an inline **Save backup** button, even after sorting or switching views.
- Preserve items past the old 50-entry cutoff. Apply the same 500-food limit to new entries and restores, and do not overwrite an unreadable shelf with sample edits.

## 0.1.1 — 2026-12-20

- Show a visible warning instead of a false success when browser storage rejects a save; keep the in-memory change available for backup.
- Add regression coverage for safe storage writes and the persistent warning state.

## 0.1.0 — 2026-12-20

- Initial public prototype: three-bucket pantry sort game, date review lane, local pantry editor, quick-meal matching, JSON backup/restore, keyboard/touch controls, and offline shell.
- Added safety and privacy boundaries: dates are reminders only; no remote services or telemetry.
