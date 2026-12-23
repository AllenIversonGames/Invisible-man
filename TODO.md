# TODO

Phase 2 polish ideas and mobile build notes for the development track.

## Gameplay and Visual Polish
- Tune countryside segment spacing so low fence runs and tall power-line spans alternate cleanly at return speed.
- Add distant warm farmhouse windows and a faint twilight horizon star layer when `backdropMode` is `countryside`.
- Add subtle tunnel exit light bloom and brief audio reverb/muffle when pulling under the concrete ceiling.
- Make the middle-console charging cord selectable or animated on the 3D console mesh itself, not only in the phone overlay.
- Save a checkpoint unlock flag in `PlayerProgress` once players reach the countryside stretch.

## Mobile and Android APK Ideas
- Package the compiled `dist/` bundle with Capacitor (`@capacitor/core` + `@capacitor/android`) or a Trusted Web Activity (TWA) rather than shipping a custom native engine rewrite.
- Keep `npm install` for the web build free of Android SDK dependencies by keeping mobile packaging config in a separate folder or branch.
- Enlarge touch jump, slide, lane-shift, and slow-mo zones for thumbs and honor device safe-area insets in landscape orientation.
- Lock orientation to landscape for the side-window and highway views and add a low-power render preset (lower pixel ratio cap and disabled shadows) for mid-range phones.
- Verify Web Audio unlock on first touch and resume audio cleanly after Android app background/foreground transitions.
- Sign release APKs outside the repo using GitHub Actions secrets before sharing builds publicly.
