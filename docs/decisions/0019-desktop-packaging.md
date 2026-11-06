# 0019 - Desktop packaging: electron-builder, unsigned builds, built once, released from a tag

**Status**: Accepted pending the owner's checks on a Mac, a Windows machine and a Linux desktop listed under "To check by the owner" (change `desktop-packaging`, 2026-10-22). Builds on 0017 and 0018 (the shell) and amends 0009 (CI). **Amended 2026-10-27 by [0043](0043-file-association.md)**: the macOS life cycle (the last window closed no longer quits the app there) and the `.ttufx` document type declared by the packages.

## Context

The shell ran only unpackaged, from a clone with Node and Rust. Three questions of 0017 could only be answered by a package: does the app still find its page and its core inside an `asar` archive, does it work on Windows at all, and which notices travel with it. The CI budget is tight: the repository is private on the Free plan, 2 000 minutes a month, macOS counts 10x and Windows 2x.

Decided by the owner: electron-builder (not Forge), unsigned builds, no auto-update, the page and the core built once on Linux and packaged on each system without Rust, packaging on version tags and by hand plus a cheap Linux smoke on `main`, `LICENSE.electron.txt`, `LICENSES.chromium.html` and `THIRD_PARTY_NOTICES` in every package. The rest was chosen by the orchestrator under the owner's delegation (marked below).

## Decisions

- **electron-builder 26.15.3**, pinned exactly (the `latest` dist-tag on 2026-10-22; the `v26` tag already says 26.18.0 and `next` is a 27 alpha, neither taken), configured in `electron-builder.yml`, bumped by hand like Electron. `npmRebuild: false`. Output in `release/` (git-ignored).
- **Identity** (orchestrator's choice): product name `unFIX board` (`productName` in `package.json`, which is also what `app.getName()` reports and what the macOS menu shows; before this change the app reported `timetounfix`); executable `timetounfix` on Linux and Windows, the `.app` is `unFIX board.app`; files `timetounfix-<version>-<os>-<arch>.<ext>`; app id `io.github.marcdugue-hub.timetounfix` (the GitHub account is the only namespace the owner is known to control; the id cannot change without losing the macOS preferences and the Windows install identity); copyright `Marc Dugué, Le sens de l'IA` (0004); the deb maintainer and the `package.json` author carry the GitHub noreply address, never a private one.
- **Version**: the `version` of `package.json` is the single source, now `0.1.0`. A release is the tag `v<version>`; `scripts/release-tag.ts` (tested by Vitest) fails a run whose tag and version disagree and says whether the tag is a pre-release (a hyphen suffix).
- **Icon** (orchestrator's choice): a small original mark (rounded square, a ring and a disc) drawn in `build/icon.svg` and rasterized to `build/icon.png` (1024 x 1024, 39 KB) by `scripts/make-icon.mjs` with Playwright's Chromium; electron-builder derives `icns` and `ico`. No pictogram of `assets/pictos/`, no unFIX artwork, no Microsoft Office icon. A placeholder like the pictograms: replace before a public release (0004).
- **Targets**: macOS `dmg` as two files (x64 and arm64, not `universal`), Windows NSIS x64, per-user and one-click (no administrator rights), Linux `AppImage` and `deb` x64. No update metadata is written (no `latest-*.yml`, no block map). No Windows ARM or Linux ARM.
- **Unsigned.** An unsigned arm64 macOS binary does not run at all, so the macOS app is **ad-hoc signed** (`identity: "-"`, hardened runtime and notarization off): no certificate and no secret. It is not a developer signature and still triggers Gatekeeper on a downloaded copy; the README documents the bypass, and the Windows SmartScreen one.
- **What goes into the package**: `electron/dist`, `dist`, `package.json` and `electron/package.json` (without it the compiled shell would be read as an ES module, the root package being one). The libraries the page bundles (`react`, `react-dom`, TipTap) moved to `devDependencies`, so no `node_modules` travels. `asar` stays on, and **it broke nothing**: `PAGE_ROOT` resolves inside the archive, `readFile` and the WASM load read through Electron's asar support, the packaged smoke passes without `asarUnpack`.
- **Notices**: Electron's `LICENSE` is shipped as `LICENSE.electron.txt` and `LICENSES.chromium.html` next to the executable on Windows and Linux (electron-builder does it), and **added to `Contents/Resources` on macOS**, where it does not (the macOS Electron zip keeps them outside the app). `npm run package` first runs `node node_modules/electron/install.js` (`prepackage`), so that `node_modules/electron/dist` exists; `LICENSE-MIT` and `LICENSE-APACHE` go to the resources folder of each package and `THIRD_PARTY_NOTICES` travels inside the page.
- **Electron fuses** are left at their defaults: Playwright's `_electron` needs the Node CLI inspect fuse on. Hardening is a follow-up that has to keep a way to test the package.
- **Build once** (`package-linux.yml`, reusable): one Linux job builds the page, the core and the shell and uploads the artifact `app-build`; the packaging jobs download it and run electron-builder with no Rust, Vite or `tsc`.
- **macOS lifecycle** (orchestrator's choice): unchanged, the last window closed quits the app on every system. **Amended by [0043](0043-file-association.md)**: on macOS the app stays alive with no window, a Dock click opens a blank one, and New and the recent files work with no window; Windows and Linux keep quitting. The macOS convention (stay alive with no window, a dock click opens a blank one) is not adopted: with no window the File menu's Open, Save and Undo would look enabled and do nothing, a working "New window" needs main-process commands (the file association change owns them), and the branch cannot be tested on a Linux runner. Revisit with file association. Cmd+W on the last window quits; unsaved work is lost either way (no dirty prompt, 0018).
- **The packaged smoke** (`e2e-packaged/`, `playwright.packaged.config.ts`, `npm run test:packaged`, `TTUFX_APP` names the executable) runs on the real artifact: the AppImage on Linux (`APPIMAGE_EXTRACT_AND_RUN=1`, `xvfb-run -a`), the executable of the unpacked app on macOS and Windows. A package has no test hook, so the tests use the toolbar and the palette like a user: the package starts with its core (a shape placed from the palette appears), nothing is loaded from the network, Save writes a valid `.ttufx`, the app names itself, the test launch setting is ignored, no developer tools menu, the notices are in the package. The dmg and the NSIS installer are not run on CI; the deb is checked structurally (`dpkg-deb -I` and `-c`).
- **Workflows**: `package-smoke.yml` (Linux half) on pushes to `main` (the deny-list of `e2e.yml` plus the workflows that cannot change what is packaged) and, orchestrator's choice, on pull requests that touch a packaging file (an allow-list); `package.yml` on tags `v*` and `workflow_dispatch`: tag check, Linux, macOS, Windows, `collect` (`SHA256SUMS.txt` written and verified with `sha256sum --check`, one artifact `release-files`), `release` (tags only, the only job with `contents: write`, `gh release create --draft --verify-tag --generate-notes`, `--prerelease` for a suffix tag). **A run never publishes**: a release is a draft the owner reads, tests and publishes by hand. A manual run is a full dry run that publishes nothing. macOS and Windows wait for the Linux smoke, so a Linux failure costs no expensive minute.
- **A workflow that exists only on a branch cannot be dispatched** (`gh workflow run` answers 404 until the file is on `main`). The first dry run of `package.yml` was therefore made from a temporary `push` trigger on the branch of this change, removed before the merge.
- **Dependabot or Renovate** for Electron, electron-builder and the actions: still a follow-up, not built.

## Measures

Local (this Mac, Apple silicon, macOS 26):

| Measure | Value |
|---|---|
| Notices in the macOS bundle | `LICENSE.electron.txt`, `LICENSES.chromium.html`, `LICENSE-MIT`, `LICENSE-APACHE` in `Contents/Resources`; `THIRD_PARTY_NOTICES` inside `app.asar` and served by the page |
| Signature (`codesign -dv`) | `Signature=adhoc`, `TeamIdentifier=not set`, `flags=0x2(adhoc)`; `codesign --verify --deep --strict` passes |
| Size | arm64 app 259 MB, x64 app 266 MB; `dmg` arm64 120 MB, x64 127 MB (about 40 s for one app with `--dir`, the two dmg about 70 s) |
| Gatekeeper | `spctl --assess` says `rejected` for the copy taken out of the dmg with a quarantine attribute set by hand: expected for an ad-hoc signature |
| Start with a hand-set quarantine | With `com.apple.quarantine` set to `0081;...;Safari;`, `open` started the app (it ran translocated, no dialog was seen); a real download sets the mark through the browser and shows the Gatekeeper dialog, which is in the owner's checks |
| Packaged smoke (unpacked arm64 app) | 8 tests, all green, about 13 s |

The CI measures are in "Result of the pull request" below.

## Carried risks

- **Windows is still unproven by a person**: the packaged smoke runs on a Windows runner at every dry run and every release, but real accelerators (`Ctrl+Y`), the atomic rename over a file another process holds open, and the NSIS install and uninstall are not exercised (owner's checks).
- **The macOS ad-hoc app may not open on every version or on Intel**: the README documents the bypasses; the x64 app is never launched in CI (no Intel runner paid for).
- **The repository is private**: a Release is downloadable by collaborators only. Distributing to workshop participants waits for the public-repository decision (0004), or uses a manual share of the artifacts with `SHA256SUMS.txt`.
- **Runner flakes**: a re-run of a failed job is allowed for infrastructure failures only; a test defect is fixed (0009). The draft release is created only after every smoke passed.
- **Cost**: macOS only on tags and manual runs; revisit if the quota runs short. A release run is about 70 to 100 billed minutes.
- **The product name `unFIX board` (a third party's mark) and the app id** are placeholders to settle before a public release; only `productName` and the title change for a neutral name, the app id does not. The icon is settled: see decision 0064 (`app-icon`).
- **Electron fuses, signing, notarization, auto-update, file association, Dependabot or Renovate** are not done (see `docs/open-questions.md`).
- **Packaging from `~/Documents` on a Mac with iCloud Drive can fail** (`codesign` refuses the extended attributes the file provider adds; the file provider can also evict files, which makes reads fail with `EDEADLK`). Not a CI problem; build with `-c.directories.output=<a folder outside iCloud>`.

## To check by the owner

On a Mac (Apple silicon, and an Intel Mac if there is one):

1. Download the dmg from a draft release (or the artifact of a manual run) with a browser, open it, drag the app to Applications, open it: Gatekeeper says it cannot be verified, and Privacy and Security, Open Anyway (macOS 15 and later), or Control-click, Open, starts it. The app has the new icon, the name `unFIX board`, the French or English menu of the system.
2. In the installed app: open a file, save, undo, quit with Cmd+Q (the 0017 and 0018 lists).
3. `xattr -dr com.apple.quarantine "/Applications/unFIX board.app"` opens it with no dialog.

On a Windows machine:

4. Run the NSIS setup: SmartScreen shows "More info", "Run anyway"; the app installs for the user with no administrator prompt, starts, and is listed in Apps, where Uninstall removes it.
5. In the app: Ctrl+Z, Ctrl+Y, Ctrl+S, Ctrl+O, Save over a file that is open in another program (the alert says it could not be saved, the old file is intact).

On a Linux desktop:

6. The AppImage starts after `chmod +x` (with `libfuse2t64` on Ubuntu 24.04); the deb installs with `sudo apt install ./file.deb`, the app is in the application menu with its icon, and `sudo apt remove` removes it.

The owner's answer is recorded here before the change is archived: *(to fill in)*.

## Result of the pull request

All checks green (PR #23). The Linux half of the packaging ran on the pull request itself (`package-smoke.yml`, triggered by the packaging files of the change): `Build the page, the core and the shell` 50 to 60 s, `Package and smoke-test (Linux)` 2 min 16 s (Electron download and AppImage and deb build about 90 s with an empty cache, the deb check 4 s, the smoke on the AppImage 19 s), so about 3 min 10 s of wall time and about 4 billed minutes (each job rounds up to a minute). The other checks of the pull request: lint, typecheck, build, unit tests 1 min 19 s; desktop smoke 2 min 1 s; the Chromium shards 8 min 11 s and 6 min 37 s; fluidity 2 min 10 s; guard 8 s.

**The dry run of `package.yml`** (run 39690514566, from a temporary `push` trigger on the branch, since a workflow that is not on `main` cannot be dispatched; no tag, the `release` job skipped, nothing public): green on the three systems in 7 min 50 s of wall time.

| Job | Duration | Billed (rounded up per job, multiplier) |
|---|---|---|
| Check the tag | 7 s | 1 min |
| Linux / build | 59 s | 1 min |
| Linux / package and smoke | 2 min 17 s | 3 min |
| macOS (two dmg, smoke on the arm64 app) | 2 min 8 s (`npm ci` 9 s, package 77 s, smoke 11 s, upload 11 s) | 3 min x 10 = 30 |
| Windows (NSIS, smoke on `win-unpacked`) | 3 min 42 s (`npm ci` 23 s, package 2 min 34 s, smoke 11 s) | 4 min x 2 = 8 |
| Collect | 33 s | 1 min |
| **Full run** | | **about 44 billed minutes** |

That is below the estimate of 70 to 100 made at the proposal: macOS is two thirds of it. A release (a tag) costs the same plus the `release` job (seconds). `main` and pull requests that touch packaging files cost about 4 billed minutes each. The monthly quota is 2 000 minutes: one dry run and a handful of pull requests a month is about 5 to 10 percent.

The packaged smoke passed all 8 tests on macOS (arm64) and Windows (so the notices of Electron and Chromium are in both packages, the page and the core load from the `asar`, the test launch setting is ignored and the app names itself) and on the AppImage; the deb check passed. The artifact `release-files` holds the five installers (`timetounfix-0.1.0-mac-arm64.dmg`, `-mac-x64.dmg`, `-win-x64.exe`, `-linux-x86_64.AppImage`, `-linux-amd64.deb`, 100 to 127 MB each) and a `SHA256SUMS.txt` of five lines that verifies with `sha256sum --check` (re-checked after downloading the artifact).
