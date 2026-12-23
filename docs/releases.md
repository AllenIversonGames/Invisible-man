# Windows Releases

This repository includes a small Electron wrapper (`electron/main.cjs`) and builder config (`electron-builder.yml`) plus a GitHub Actions workflow (`.github/workflows/release-exe.yml`) that produces a portable Windows `.exe`.

## Why Electron Isn't in `package.json`

`electron` and `electron-builder` are large binaries that are unnecessary for browser development or running `npm run build`. The workflow installs them only inside the CI build job using `--no-save`, so regular `npm install` stays fast and lightweight.

## Automatic Builds on Push

The workflow at `.github/workflows/release-exe.yml` runs on `windows-latest`:
- Push to `main` or `dev`: builds `dist/` and creates a portable `.exe` uploaded as a branch-named workflow artifact.
- Push a tag matching `v*` (for example `v0.1.2-alpha`): builds the portable `.exe`, uploads it as an artifact, and attaches it to a GitHub Release for that tag. Tags containing a hyphen are marked as pre-releases automatically and do not overwrite Latest.
- Manual run: open the Actions tab in GitHub and trigger `Build Windows EXE` via `workflow_dispatch`.

Example pre-release tag:

```bash
git push origin dev
git tag v0.1.2-alpha
git push origin v0.1.2-alpha
```

## How the Desktop Wrapper Works

`electron/main.cjs` launches a minimal static HTTP server bound strictly to `127.0.0.1` on an ephemeral port to serve the compiled `dist/` directory. That keeps Vite asset URLs identical between browser builds and the desktop `.exe` without exposing a server to the local network or loosening Electron security (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).

When the app window closes, the local HTTP server shuts down cleanly.

## Building Locally on Windows

If you want to produce the `.exe` on your own machine without pushing to GitHub:

```bash
npm install
npm run lint
npm run build
npm install --no-save electron electron-builder
npx electron-builder --win portable --config electron-builder.yml --publish never
```

The output file will appear inside `release/`.

## Optional Polish Before Public Distribution

- Add a Windows app icon at `build/icon.ico` and reference it under `win.icon` in `electron-builder.yml`.
- Configure code signing certificates via GitHub repository secrets if you want to remove Windows SmartScreen warnings on downloaded builds.
- Bump `version` in `package.json` before tagging a release so the `.exe` filename matches the Git tag.
