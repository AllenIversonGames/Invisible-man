# The Invisible Parkour Man

A 3D side-scrolling and highway parkour runner played from the backseat window of a moving car. Your phone dies on the ride home, you look out the glass, and the figure you used to imagine as a kid starts sprinting along the power lines.

Built with React, TypeScript, Tailwind CSS, and Three.js. All textures and sound effects are generated procedurally in the browser with no external media downloads required.

## Controls

Side window (power lines, rooftops, billboards, fences):
- Jump / double jump: `Space`, `W`, or `Up`
- Slide under signs / fast-fall in midair: `S`, `C`, `Down`, or `Left Ctrl`
- Drift forward or back across the window frame: `A` / `D` or `Left` / `Right`

Front windshield (highway car-to-car rush):
- Shift lanes: `A` / `D` or `Left` / `Right`
- Jump / double jump: `Space`, `W`, or `Up`
- Slide under overhead gantry signs / fast-fall: `S`, `C`, `Down`, or `Left Ctrl`

General:
- Slow-Mo Vision: hold `Shift`, `F`, or right-click
- Pause: `Esc` or `P`
- Quick restart during a run: `R`
- Gamepad: A/Cross to jump, B/Circle or X to slide, D-pad or left stick for lane shifts, shoulder triggers for slow motion

## Nostalgia Themes

You can switch visual overlays and lighting at any time from the menu or in-game HUD:
- Golden Dusk
- Rainy Night (adds rain streaks and animated windshield wipers)
- VHS 2004
- Amber Memory
- Early Dawn
- Memory Trip (hazy dreamy twilight overlay)

In Daydream Cruise, press `1`, `2`, or `3` (or click the compact switcher in the top-left corner) to swap freely between city power lines, highway car hopping, and the countryside line.

## Local Setup

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Useful scripts:
- `npm run dev` starts the Vite dev server on port 3000
- `npm run build` compiles the production bundle into `dist/`
- `npm run preview` serves the built `dist/` bundle locally
- `npm run lint` runs TypeScript type checking (`tsc --noEmit`)
- `npm run clean` deletes `dist/` and `release/`

Runtime `dependencies` only include `react`, `react-dom`, `lucide-react`, and `three`. Build tools and types stay in `devDependencies`.

## Project Layout

```text
src/
  App.tsx                  Top-level UI shell and engine binding
  components/
    HUD.tsx                In-run telemetry, theme switcher, slow-mo meter
    IntroSplash.tsx        Phone battery shutdown intro overlay
    Menus.tsx              Title screen, pause menu, settings, run summary
    ThemeOverlay.tsx       Screen-space CSS overlays per theme
    TunnelChargerOverlay.tsx Tunnel and middle-console charger cutscene UI
  game/
    audio.ts               Web Audio synth, footsteps, wind, rain, slow-mo warp
    cabin.ts               3D car interior, dashboard, console cord, wipers
    character.ts           Articulated InvisibleRunner rig, scarf, particles
    engine.ts              Main loop, physics, camera blend, input, transitions
    scrollingWorld.ts      Pooled side segments, highway traffic, tunnel, countryside
    storage.ts             localStorage read/write helpers for records and settings
    textures.ts            Procedural canvas textures for brick, asphalt, signs
    themes.ts              Color, lighting, fog, and overlay definitions
    types.ts               Shared TypeScript types
electron/
  main.cjs                 Minimal desktop shell for Windows portable exe builds
docs/
  architecture.md          How the engine and rendering pieces fit together
  extending.md             Guide for adding levels, themes, cars, and obstacles
  releases.md              Packaging and GitHub Actions Windows exe instructions
  optional/
    model-training-rules.md Optional guidelines for training ML agents on the game
```

## Documentation

If you want to build this out into a larger game, start with:
- [Architecture](docs/architecture.md)
- [Extending the Game](docs/extending.md)
- [Windows Releases](docs/releases.md)
- [Patch Notes](PATCH_NOTES.md)
- [TODO](TODO.md)
- [Optional Model Training Rules](docs/optional/model-training-rules.md)

Note: This codebase is currently on `v0.1.2-alpha`, with the grounded tunnel-to-countryside checkpoint, Endless countryside cycling, Daydream free area swap, and the Memory Trip theme.
