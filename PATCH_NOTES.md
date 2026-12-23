# Patch Notes

## v0.1.2-alpha (Pre-release)

### Tunnel to Countryside Transition and Checkpoint
- Snapped the runner directly onto the active power line when exiting the tunnel cutscene and shifted countryside opener segments to overlap under the spawn point so players never start airborne or over a gap.
- Added a `3.0s` grace bounce window and `0.35s` coyote time on entering `side_countryside` (and when switching areas in Daydream Cruise).
- Saved a `reachedCountryside` checkpoint flag in `PlayerProgress` once the tunnel cutscene completes, unlocking a Countryside Checkpoint button on the main menu.

### Phase 2 World and Cabin Polish
- Tuned countryside segment pacing to alternate cleanly between tall power-line spans and low wooden fences with tighter gaps.
- Added warm glowing farmhouse windows and a subtle twilight star layer in `countrysideGroup`.
- Added a soft tunnel exit glow plane and gentle audio lowpass muffle (`sound.setTunnelMuffle`) while inside the tunnel.
- Added a 3D curved charging cord mesh on the middle console in `CarCabin` that glows softly when plugged in.

### Modes and Final Theme
- Endless Side Window now alternates between the city skyline and countryside every `260m` with a safe grounded snap and brief grace timer.
- Daydream Cruise can now switch freely between Lines (`1`), Cars (`2`), and Country (`3`) using either the compact top-left switcher or number keys.
- Added the final nostalgia theme, **Memory Trip**: hazy lavender/rose/peach twilight grading with a gentle slow-breathing halo layer that stays clear and readable.

### Release Workflow
- Bumped `package.json` version to `0.1.2-alpha`.
- Updated `.github/workflows/release-exe.yml` to build Windows `.exe` artifacts on pushes to `main` and `dev` as well as `v*` tags, with automatic `prerelease` and `make_latest` handling.

## v0.1.1-alpha (Pre-release)

- Tilted the cabin camera slightly upward and forward for the front windshield view and roof-hop transition arc.
- Added the tunnel cutscene with the dead phone and middle-console charger beat leading into the countryside backdrop swap.
- Added automatic pre-release tagging for hyphenated version tags in GitHub Actions.
