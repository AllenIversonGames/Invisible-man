# TODO

Remaining Phase 2 polish ideas and mobile build notes.

## Completed in v0.1.2-alpha
- Tuned countryside segment spacing and grounded opener overlap.
- Added warm farmhouse windows and faint twilight horizon stars in `countryside`.
- Added tunnel exit light glow and audio lowpass muffle under the concrete ceiling.
- Added animated 3D middle-console charging cord mesh on `CarCabin`.
- Added `reachedCountryside` checkpoint unlock in `PlayerProgress`.
- Added countryside rotation in Endless Side Window and free area switching in Daydream Cruise.
- Added the `Memory Trip` nostalgia theme.

## Mobile and Android APK Ideas
- Package the compiled `dist/` bundle with Capacitor (`@capacitor/core` + `@capacitor/android`) or a Trusted Web Activity (TWA) rather than shipping a custom native engine rewrite.
- Keep `npm install` for the web build free of Android SDK dependencies by keeping mobile packaging config in a separate folder or branch.
- Enlarge touch jump, slide, lane-shift, and slow-mo zones for thumbs and honor device safe-area insets in landscape orientation.
- Lock orientation to landscape for the side-window and highway views and add a low-power render preset (lower pixel ratio cap and disabled shadows) for mid-range phones.
- Verify Web Audio unlock on first touch and resume audio cleanly after Android app background/foreground transitions.
- Sign release APKs outside the repo using GitHub Actions secrets before sharing builds publicly.
