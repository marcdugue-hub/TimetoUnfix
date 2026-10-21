# Proposal

## Why

The desktop shell (changes `electron-spike` and `electron-shell`, decisions 0017 and 0018) runs only unpackaged, from a clone with Node and Rust. Nobody can install it, and three questions the decisions left open can only be answered by a package: does the app still find its page and its core inside an `asar` archive, does it work on Windows at all, and what notices must travel with it. Packaging also has to respect a tight CI budget (GitHub Free, 2 000 minutes a month, macOS at 10x and Windows at 2x).

## What Changes

- **electron-builder** (owner's choice) builds a macOS `dmg`, a Windows NSIS installer, and a Linux AppImage and `deb`. Builds are **unsigned**: no secret, no notarization, no auto-update.
- The renderer and the WASM core are **built once on Linux**; each OS runner only runs `npm ci` and electron-builder, with no Rust toolchain.
- New workflow `package.yml` on version tags `v*` and manual dispatch: build once, package on the three OSes, smoke-test the packages, then (tags only) publish a **draft GitHub Release** with the artifacts and a `SHA256SUMS.txt`. New workflow `package-smoke.yml` runs the Linux half cheaply on `main` and on pull requests that touch packaging files.
- A **packaged smoke test** (`e2e-packaged/`, Playwright `_electron` on the real artifact: the AppImage on Linux, the unpacked app on macOS and Windows) proves the package starts with its core, has no test hook, saves a valid file and carries the notices.
- The package carries `LICENSE.electron.txt`, `LICENSES.chromium.html`, `THIRD_PARTY_NOTICES` and the project's own two license files.
- App identity: product name, app id, version from `package.json` (tag `v<version>`, checked), a neutral generated icon.
- A root `README.md` (there is none yet) with install instructions and the macOS Gatekeeper and Windows SmartScreen warnings of unsigned builds.
- Decision 0009 gets an amendment, a new decision 0019 records the packaging choices and measures, `AGENTS.md` gets the new commands, `docs/open-questions.md` is updated (lifecycle answered, signing and auto-update still open).
- No change to the app's behavior: the macOS lifecycle stays "last window closed quits" (see design D8).

## Capabilities

### New Capabilities
- `desktop-packaging`: what an installable build of the desktop app must keep true (it starts and works like the unpackaged app, has no test hook, ships the license notices, identifies itself) and how a release is built (tag and version agree, draft release, checksums).

### Modified Capabilities

(none: the requirements of `desktop-shell` already hold for a packaged build and are proven again by the packaged smoke)

## Impact

- New: `electron-builder.yml`, `build/` (icon source and PNG), `e2e-packaged/` and `playwright.packaged.config.ts`, `scripts/release-tag.ts` (+ test), `.github/workflows/package.yml`, `.github/workflows/package-smoke.yml`, a reusable `.github/workflows/package-linux.yml`, `README.md`, decision 0019.
- Changed: `package.json` (version `0.1.0`, `description`, `author`, `homepage`, the bundled libraries move to `devDependencies`, `electron-builder` pinned exactly, scripts `package`, `test:packaged`), `package-lock.json`, `.gitignore` (`release/`), `tsconfig.json` and `vite.config.ts` (the `scripts/` test), `AGENTS.md`, decisions 0009, 0017 and 0018 (status notes), the decisions index, `docs/open-questions.md`.
- New dev dependency: `electron-builder` (exact version, latest stable at apply time, bumped by hand like Electron). Dependabot or Renovate stays a follow-up, not built.
- CI cost: a Linux packaging run on `main` (about 6 to 8 minutes, 1x); a release run is about 70 to 100 billed minutes (macOS is most of it), a few percent of the monthly quota per release.
