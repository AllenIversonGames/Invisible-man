# Extending the Game

This document covers the main places to edit if you want to turn this prototype into a fuller indie release.

## Key Tuning Constants

In `src/game/engine.ts`:
- `GRAVITY` (`28.5`): global downward acceleration for both side and highway stages.
- `STAGE_LENGTH_METERS` (`280`): distance in Story mode before the runner transitions between the side window and front windshield.
- Jump buffer (`0.16s`): allows pressing jump slightly before landing.
- Coyote time: `0.14s` on side-window platforms, `0.3s` on moving highway cars.
- `highwayGraceTimer` (`2.8s`): opening protection window after entering `front_highway`. Dropping to asphalt during this window bounces the runner back up instead of ending the run.

In `src/game/scrollingWorld.ts`:
- `SIDE_LANE_Z` (`-7.2`): depth of the side-window running plane relative to the cabin.
- `HIGHWAY_LANE_ZS` (`-3.2`, `0.0`, `3.2`): lateral coordinates for the three highway lanes.
- `getHighwaySurfaceAt`: currently grants `1.85` units of lateral tolerance, `0.95` units of bumper length padding, and `1.15` units of step-up snap below `roofY`.

## Adding a Nostalgia Theme

1. Add the new ID to the `ThemeId` union in `src/game/types.ts`.
2. Add the matching `ThemeConfig` entry to `THEMES` and append it to `THEME_LIST` in `src/game/themes.ts`.
3. Define the screen-space overlay class (for example `.theme-overlay-snow`) in `src/index.css` and render any custom grain, vignette, or weather accents in `src/components/ThemeOverlay.tsx`.
4. If the theme uses wipers or rain sound, set `hasRain` or `hasWipers` to `true` in `themes.ts`.

## Adding New Highway Vehicle Types

1. Add the kind name to `HighwayVehicle['kind']` in `src/game/scrollingWorld.ts`.
2. Extend the vehicle builder in `createScrollingWorld` (`src/game/scrollingWorld.ts`) with its mesh proportions, `length`, `width`, `roofY`, and relative speed range.
3. Keep `roofY` aligned with the rendered roof geometry so landing dust and sparks stay grounded on the metal.
4. Test high vehicles (`roofY >= 2.2`) against `HighwayOverheadSign.clearY` so players always have a clean slide clearance.

## Adding Side-Window Set Pieces

Side segments are generated inside `createScrollingWorld` in `src/game/scrollingWorld.ts`. When adding new rooftop props or gaps:
- Keep gap widths comfortably below max single-jump range at `baseSpeed` (`14.8`) with gravity `28.5` and jump velocity `12.6`.
- Pair every `slide` obstacle with a high-contrast visual frame or caution stripe so players can read it early through the car window glass.
- Update `textures.ts` if you need a new procedural surface texture; avoid external image URLs if you want offline portability.

## Adding New Stages or Game Modes

1. Add your stage identifier to `StageKind` or mode to `GameMode` in `src/game/types.ts`.
2. Wire initial setup inside `ParkourGameEngine.startRun()` in `src/game/engine.ts`.
3. Add a stepping function called from `updateGameplay()`.
4. Add a menu button or stage selector entry in `src/components/Menus.tsx`.
5. If the new mode tracks its own best distance, add a field to `PlayerProgress` in `src/game/types.ts` and default it in `src/game/storage.ts` so older saves migrate cleanly.

## Expanding Persistence

Right now progress is stored locally in `localStorage`. If you later add Steam Cloud, Electron file saves, or online leaderboards, wrap `loadProgress`, `saveProgress`, and `clearProgress` in `src/game/storage.ts` behind an async adapter interface while keeping `localStorage` as a fallback.

## Ideas for a Full Game

- District progression (suburbs, industrial bridge, elevated rail, coastal highway, tunnel section).
- Replay ghosts built by recording `(t, stage, x, y, z, action)` keyframes.
- Custom scarf colors, shoe trails, and unlockable outfits earned with Memory Echoes.
- Accessibility options for one-button play, adjustable game speed, and stronger high-contrast ledge outlines.
- Local soundpack support for ambient radio loops recorded under your own license.
