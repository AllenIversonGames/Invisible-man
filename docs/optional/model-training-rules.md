# Optional: Model Training Rules

These guidelines are optional and apply if you want to train your own reinforcement learning agent, vision model, or gameplay bot on this project.

## 1. Keep Training Isolated from Human Records

- Use a separate save key or disable `localStorage` persistence when running automated training episodes so bot runs do not overwrite human best distances, combos, or unlocks.
- If you ever add online leaderboards or replay sharing to a fork, mark automated runs explicitly as `agent` or keep them on a separate board.

## 2. Prefer Clean State Observations

If you add a headless or debug observation hook inside `src/game/engine.ts`, expose compact, normalized numbers rather than scraping the DOM or reading pixels unless vision-based control is specifically what you are studying:
- `stage`: one-hot encoding for `side_powerlines`, `transition_to_front`, `front_highway`, `transition_to_side`, `side_return`
- `runner`: relative `rX`, `rY`, `rZ`, `vY`, `grounded`, `hasDoubleJump`, `coyoteTimer`, `slideTimer`, `focusEnergy`, `slowMoActive`
- `lookahead`: nearest upcoming side segments (start/end distance, surface height, obstacle kind) or nearest vehicles per highway lane (`distanceX`, `roofY`, `length`, `speedRel`) and overhead gantry sign distance

If training from pixels, downscale screenshots consistently (for example `160x90` or `128x72`), lock the theme to a fixed preset during baseline evaluation, and test generalization across all five themes afterward.

## 3. Discrete Action Space

Mirror the same controls available to human players so policies remain fair and readable:
- `jump` (tap or hold duration for variable height)
- `slide_or_fastfall`
- `lane_left` / `lane_right` (also acts as subtle horizontal drift on side window)
- `slow_mo` (optional toggle or hold)

Do not let the agent bypass jump cooldowns, coyote timers, gravity, or vehicle collision rules.

## 4. Determinism and Simulation Speed

- Replace `Math.random()` inside `src/game/scrollingWorld.ts` with a seeded PRNG during training runs so seeds can be reproduced and held out for validation.
- Step the physics with a fixed timestep (for example `1 / 60` seconds) rather than wall-clock `requestAnimationFrame` delta when accelerating training.
- Always test trained agents back on real-time rendering (`60 Hz`) and at least once on the `0.32x` slow-mo time scale transition to verify they do not rely on frame-rate quirks.

## 5. Reward Shaping Guidelines

Keep rewards aligned with enjoyable parkour flow:
- Positive: forward distance gained, clean car hops, wire grind chains, vaulted AC units, collected Memory Echoes.
- Small penalty: hitting an overhead sign or dropping combo.
- Terminal penalty: falling to the street or asphalt outside grace windows.
- Avoid rewarding endless stalling in midair or spamming slow-mo when no hazard is present.

## 6. Licensing, Data, and Attribution

- Only record inputs, frames, or telemetry from your own sessions or players who have explicitly opted in.
- Do not bundle someone else's proprietary model weights or copyrighted audio/video into this repository.
- When publishing trained demos, videos, or benchmarks, clearly state that gameplay was driven by a trained model, note the evaluation seed set and theme(s), and mention the version of the game tested.
- Keep experimental training scripts under a separate folder (for example `training/` or an external repo) so `npm install` for the game itself stays small and dependency-free.
