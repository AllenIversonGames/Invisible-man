# Architecture Overview

The game keeps React as a thin UI shell over a self-contained Three.js simulation in `src/game/engine.ts`. React never runs per-frame logic; the engine pushes throttled `HudSnapshot` objects via callbacks.

## Rendering and Frame Loop

`ParkourGameEngine` creates the WebGL renderer, scene, perspective camera, sky dome shader, and lighting rig (`HemisphereLight`, key `DirectionalLight`, and rim `DirectionalLight`).

On hardware GPUs it schedules frames with `requestAnimationFrame`. When `detectSoftwareWebGL()` detects software rendering (SwiftShader, llvmpipe, softpipe), it switches to a `fenceSync`-paced loop so the browser does not queue overlapping frames and freeze the tab. Shadows are also disabled automatically on software WebGL.

## Car Cabin and Dual-Window Camera

`src/game/cabin.ts` models the backseat interior, roof frame, windshield, side window frame, and animated wipers. Rather than loading two separate scenes, the camera sits inside the cabin and interpolates between two views using `camViewBlend`:
- `0.0`: looking out the left side window toward `SIDE_LANE_Z` (`-7.2`)
- `1.0`: looking forward through the windshield across three highway lanes (`HIGHWAY_LANE_ZS` at `-3.2`, `0.0`, `3.2`)

During `transition_to_front`, the runner jumps off the side power line, lands on the car roof (triggering cabin shake, dust, and `playRoofThud`), and leaps off the hood while `camViewBlend` eases from `0` to `1` and the camera tilts slightly up and forward. `transition_to_side` reverses the sequence to bring the player back to the skyline wires.

After `side_return` in Story mode, `tunnel_charger` pulls the car through a concrete tunnel enclosure (`tunnelGroup`), tilts the camera toward the center console while the dead phone plugs in (`chargerLedMat` switches from slate to green), then swaps `backdropMode` from `city` to `countryside` before resuming side-window running in `side_countryside`.

## Scrolling World

`src/game/scrollingWorld.ts` pools geometry so gameplay does not allocate new meshes mid-run:
- `SideSegment`: power lines (with catenary sag), brick rooftops, wooden planks, and fences. In `countryside` mode, apartment and warehouse rolls swap to open power-line and fence segments.
- `HighwayVehicle`: five vehicle archetypes (`sedan`, `suv`, `taxi`, `van`, `truck`) moving along `-X` relative to the player car.
- `HighwayOverheadSign`: gantry signs that require sliding when riding tall vehicles.
- `cityBackdropGroup`, `countrysideGroup`, and `tunnelGroup`: toggled cleanly by `setBackdropMode` and `setTunnelActive` with no mid-run allocations.

Collision uses deterministic helper functions instead of a heavy physics engine:
- `sampleSideSurfaceAt(x)` returns the active side segment and exact wire/roof Y coordinate at `x`.
- `getHighwaySurfaceAt(x, laneZ, footY)` returns the highest overlapping vehicle roof within a generous lane and bumper forgiveness margin.

## Character Rig

`src/game/character.ts` builds `InvisibleRunner` out of stylized, articulated clothing pieces: beanie, sunglasses rim, hoodie torso with zipper and sling pack, floating gloved hands, sneakers with rounded toe boxes and heel pull-tabs, plus a dynamic scarf trail and burst particle pool (`dust`, `spark`, `ring`).

Animation poses are driven directly by physics state (`ParkourAction`), runner speed, lateral tilt, and ground height so limbs match contact timing and wire-grind sparks stay aligned with the shoes.

## Slow-Mo Vision and Audio

Holding `Shift`, `F`, or right-clicking drains `focusEnergy` and scales simulation delta time (`simDt = realDt * timeScale`) without stalling HUD responsiveness or camera transition feel.

`src/game/audio.ts` synthesizes road rumble, rain ambience, synth music, footsteps per surface, jump whooshes, wire grind hiss, roof thuds, and collectibles through Web Audio. `sound.setTimeScale(timeScale)` lowers filter cutoff and playback pitch smoothly while Slow-Mo Vision is active.

## Themes and Persistence

`src/game/themes.ts` defines five lighting/fog/sky presets paired with CSS overlay classes implemented in `src/components/ThemeOverlay.tsx`. `Rainy Night` enables both the WebGL rain streaks and the animated windshield wipers.

High scores, totals, stage unlocks, and settings persist in `localStorage` under the key `invisible_parkour_man_window_v2` via `src/game/storage.ts`.
