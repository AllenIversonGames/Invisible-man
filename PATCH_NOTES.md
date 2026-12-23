# Patch Notes

## v0.1.1-alpha (Pre-release)

First tagged pre-release targeting Windows portable builds (`v0.1.1-alpha`).

### Camera
- Tilted the cabin camera slightly upward and forward when transitioning to and riding the front windshield highway view.
- Raised side-window pitch slightly so high power-line spans stay clearly framed above the door sill.
- Added a downward tilt toward the middle console during the tunnel phone-charging beat.

### Release Workflow
- Updated `package.json` version to `0.1.1-alpha`.
- Updated `.github/workflows/release-exe.yml` so version tags containing a hyphen (such as `v0.1.1-alpha`, `-beta`, or `-rc`) publish as GitHub pre-releases automatically.

### Development Track (Tunnel and Countryside)
- Added a tunnel cutscene after `side_return` in Story mode where the car pulls under sodium tunnel lights, the player checks the dead phone at `0%`, plugs it into the middle console charger, and looks back out the side window.
- Added a countryside backdrop swap (`city` to `countryside`) featuring rolling hills, pine silhouettes, barn and silo shapes, roadside fence posts, and open power-line/fence segment pacing.
- Added a subtle center console charger housing and LED indicator inside `CarCabin`.
