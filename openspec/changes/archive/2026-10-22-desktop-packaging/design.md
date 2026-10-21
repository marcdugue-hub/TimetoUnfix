# Design

## Context

- The shell is built and tested unpackaged (0017, 0018): `electron/` compiled by `tsc` to `electron/dist/`, the page built by Vite into `dist/`, the core as WASM inside `dist/`. `main.ts` finds the page with `join(__dirname, '..', '..', 'dist')`, the hook switch reads `app.isPackaged`, the Windows behavior is unproven, and 0017 says "an `asar` archive changes both: `desktop-packaging` re-measures".
- `npm run build` needs a Rust toolchain (its `prebuild` runs `build:core`); `npm run build:electron` and `npm ci` do not. Electron's binary is downloaded at first launch, not by `npm ci`.
- CI (0009): ubuntu only on pull requests; the `desktop` job in `e2e.yml` runs the unpackaged smoke (`e2e-desktop/`, which relies on `window.__e2e` and so cannot run on a packaged build). The private repository on the Free plan has 2 000 minutes a month, Windows counts 2x, macOS 10x.
- The repository is private and, by 0004, stays so until the status of `unfix/` and of the placeholder pictograms is settled. A release of a private repository is downloadable only by people with access.
- There is no root `README.md`.
- Validated by the owner (not reopened): electron-builder, unsigned, no auto-update, build once on Linux and package on each OS without Rust, packaging on version tags and manual dispatch only plus a cheap Linux packaging smoke on `main`, `LICENSE.electron.txt` and `LICENSES.chromium.html` shipped with `THIRD_PARTY_NOTICES`. The owner delegated the other choices to a recommendation; each is marked below and reported.

## Goals / Non-Goals

**Goals:**
- An installable build per system, reproducible from a tag, that behaves like the unpackaged app and is proven to by a smoke test on the real artifact.
- Few billed minutes: macOS and Windows runners only on tags and manual runs.
- The legal notices travel with every package.

**Non-Goals:**
- Signing, notarization, auto-update, Windows or macOS Store, Flatpak, Snap, an ARM Linux or Windows ARM build.
- File association and double click on a `.ttufx` (needs main-process file opening, a separate change).
- Dependabot or Renovate, Electron fuses hardening (follow-ups).
- Running the whole suite in the packaged app (smoke only, as decided).

## Decisions

### D1. electron-builder, configured in `electron-builder.yml`, pinned exactly

`electron-builder` is added to `devDependencies` at the latest stable version at apply time, pinned exactly like Electron, bumped by hand. Configuration lives in `electron-builder.yml` (not in `package.json`, which stays readable). Output goes to `release/` (git-ignored; `dist/` is Vite's). `npmRebuild: false` (no native module). Alternative: Electron Forge (the owner chose electron-builder).

### D2. Identity (recommendation, delegated)

- `productName`: `unFIX board`, the window title of the page already. Files and the Linux executable are `timetounfix` (no space): `artifactName: timetounfix-${version}-${os}-${arch}.${ext}`, `executableName: timetounfix`.
- `appId`: `io.github.marcdugue-hub.timetounfix`. Reverse-DNS needs a namespace the owner controls; no domain is known, the GitHub account is, and this is the Flathub/AppStream convention for GitHub-hosted apps. Alternatives: `com.lesensdelia.timetounfix` (a domain not known to be owned), `org.timetounfix.app` (invented). The id cannot change later without losing macOS preferences and the Windows install identity, hence the care.
- `copyright`: `Copyright (c) 2026 Marc Dugué, Le sens de l'IA` (0004). `package.json` gets `description`, `author`, `homepage` (the repository). The `deb` needs a maintainer with an address: the GitHub noreply address (`<id>+marcdugue-hub@users.noreply.github.com`, id read with `gh api user --jq .id` at apply time), never a private address in a public file.
- "unFIX" is a third party's mark. The window title already says `unFIX board`; the product name keeps it for the same reason (the app is for unFIX diagrams). If the owner prefers a neutral name before a public release, only `productName` and the title change; the appId does not.

### D3. Version and tag

The single source is the `version` of the root `package.json` (Vite already reads it for `__APP_VERSION__`; electron-builder and `app.getVersion()` read it). It starts at `0.1.0` (now `0.0.0`). Release tag: `v<version>` (`v0.1.0`, `v0.2.0-rc.1`). A pure function in `scripts/release-tag.ts` (run by Node's type stripping, tested by Vitest) checks that tag and version agree and says whether the tag is a pre-release (a hyphen suffix); the workflow's first step runs it and fails with a message naming both. Procedure, written in decision 0019 and the README's "Releasing" note: a pull request bumps the version (`npm version <v> --no-git-tag-version`), it is merged, the owner (or the agent on request) tags the merge commit `v<version>` and pushes the tag; the workflow runs. Alternative: derive the version from the tag at build time (no bump commit, but then the unpackaged app, the page and `package.json` disagree, and the check we want is lost).

### D4. Icon (recommendation, delegated)

A small original abstract mark (rounded square, flat colors, a ring and a disc), drawn as `build/icon.svg` and rasterized to `build/icon.png` (1024 x 1024, well under 20 MB) by `scripts/make-icon.mjs`, which screenshots the SVG with Playwright's Chromium (already a dev dependency, no new tool). electron-builder derives `icns` and `ico` from the PNG. It uses no glyph from `assets/pictos/` (so it needs no Lucide or Tabler notice and does not suggest an unFIX pictogram), no unFIX artwork and no Microsoft Office icon. It is a placeholder like the pictograms (0004: replace before a public release). Alternative: the Lucide `house` of the Base pictogram (ISC): recognisable but a placeholder for a placeholder, and it ties the app icon to a stand-in. The icon is not applied to unpackaged windows (not needed).

### D5. What goes into the package

- `files`: `electron/dist/**` (without `*.test.js`, none exist there), `dist/**` (the page and core), `package.json`. Nothing else, no `node_modules`.
- The libraries the page bundles (`react`, `react-dom`, the TipTap packages) move from `dependencies` to `devDependencies`: Vite inlines them, so electron-builder would otherwise copy them into the package for nothing. After the move `dependencies` is empty and the package holds no `node_modules`. Alternative: leave them and exclude `node_modules/**` in `files` (works, but the manifest keeps lying about what the runtime needs).
- `asar: true` (default). It changes `__dirname` to `.../app.asar/electron/dist`; `PAGE_ROOT` still resolves to `.../app.asar/dist`, and `readFile` is patched by Electron to read inside an asar, WASM included. This is measured by the packaged smoke ("The package starts with its core"), not assumed. Fallback if a read fails: `asarUnpack: dist/**/*.wasm` and a small change in `main.ts` (a task would be added then).
- `extraResources`: `LICENSE-MIT`, `LICENSE-APACHE` (the page's `THIRD_PARTY_NOTICES` is already in `dist/`). `LICENSE.electron.txt` and `LICENSES.chromium.html` come from electron-builder's copy of Electron's distribution; the macOS layout may differ, so the smoke lists the files on each system and, if macOS lacks them, they are added from `node_modules/electron/dist` through `extraResources` (measured at apply).
- Electron fuses are left at their defaults: Playwright's `_electron` needs the Node CLI inspect fuse on. Hardening with fuses is a follow-up that has to keep a way to test the package.

### D6. Targets

| System | Target | Notes |
|---|---|---|
| macOS | `dmg`, `x64` and `arm64` as two files, built by one runner | Not `universal` (a merged binary doubles the size and needs a merge step). `macos-latest` is arm64 and cross-packages x64; the x64 app is not smoke-tested (no Intel runner paid for). |
| Windows | `nsis`, `x64`, per-user (`perMachine: false`), one-click | No administrator rights, no directory page, fewer screens to go wrong. Windows ARM not built. |
| Linux | `AppImage` and `deb`, `x64` | The AppImage runs anywhere with FUSE; the deb integrates with apt. Category `Office`. |

**Unsigned.** An unsigned arm64 macOS binary does not run at all, so the mac build is **ad-hoc signed** (`mac.identity: "-"`, hardened runtime and notarization off): that needs no certificate or secret and still triggers Gatekeeper's "cannot be verified" on a downloaded copy, which the README explains. If the chosen electron-builder version does not support `identity: "-"`, an `afterPack` hook runs `codesign --force --deep --sign -` on the `.app`. Whether the ad-hoc app opens on the owner's Mac after the documented bypass is in the owner's checks. On Windows, `signAndEditExecutable` stays at its default if the runner can extract the tool, else it is turned off (measured at apply).

### D7. Build once, package on each OS

Job `build` (ubuntu): `npm ci`, Rust setup, `npm run build` (typecheck, core, page), `npm run build:electron`; it uploads one artifact `app-build` holding `dist/` and `electron/dist/` (both are OS-independent JavaScript, CSS and WASM). The `package` jobs (ubuntu, macos, windows) check out, `npm ci`, download `app-build` into the checkout, and run `electron-builder --<os> --publish never` with no Rust, no Vite and no `tsc`. Cost: `npm ci` plus the Electron download on each runner. Alternative: build on each OS (needs Rust three times, the exact cost the owner wants to avoid). `npm run package -- <flags>` wraps electron-builder and never rebuilds (no `prepackage` hook).

### D8. macOS lifecycle (recommendation, delegated): keep "the last window closed quits"

Closing the last window quits the app on every system, as shipped. The macOS convention (stay alive, dock click opens a blank window) is not adopted now because: with no window the File menu's Open, Save and Undo have no page to receive their key (they would look enabled and do nothing), a working "New window" and "Open with no window" need main-process commands (the file association change owns them), and the branch cannot be tested on the Linux runner, so it would ship unproven. Recorded in 0019 and `docs/open-questions.md`, to revisit with file association. Cost to the user: Cmd+W on the last window quits; unsaved work is lost either way (no dirty prompt, 0018).

### D9. Workflows

- `package-linux.yml` (reusable, `workflow_call`): `build`, `package-linux` (AppImage and deb, `npm run package -- --linux`), the Linux packaged smoke (D10), upload of the Linux artifacts. One definition, two callers.
- `package.yml`: `on: push: tags: ['v*']` and `workflow_dispatch`. Jobs: check tag against version (tags only), call `package-linux.yml`, `package-mac` and `package-windows` (each: package, then the packaged smoke on the unpacked app, then upload; `needs` the build), `collect` (all runs, tags and dispatch alike: download everything, write `SHA256SUMS.txt`, verify it, upload as artifact `release-files`), `release` (tags only, `needs: collect`, the only job with `contents: write`).
- `package-smoke.yml`: Linux half only (calls `package-linux.yml`). Triggers: push to `main` with the same deny-list of paths as `e2e.yml` plus the three other workflow files; and `pull_request` limited to an allow-list of the files that can break packaging (`electron-builder.yml`, `package.json`, `package-lock.json`, `build/**`, `electron/**`, `e2e-packaged/**`, `playwright.packaged.config.ts`, `scripts/**`, `vite.config.ts`, the packaging workflows). The pull request trigger goes one step beyond "a smoke on `main`": a change to packaging files would otherwise first fail after the merge. If the owner prefers `main` alone, drop the `pull_request` block; nothing else changes.
- `workflow_dispatch` is a full dry run: it packages and smoke-tests the three systems and collects the files with checksums, but publishes nothing. Concurrency: one run per ref, not cancelled for tags. Actions pinned to their current major like the others.
- Cost estimate (to confirm on the first runs and record in 0019): `main` smoke about 6 to 8 min at 1x; a release run about 70 to 100 billed minutes (macOS two dmgs and a smoke, about 6 to 8 real minutes at 10x, Windows about 5 at 2x, Linux about 8), once per release.

### D10. The packaged smoke

`e2e-packaged/` with `playwright.packaged.config.ts` (a third config, like the desktop one, never picked up by the main suite) and `npm run test:packaged`. `TTUFX_APP` names the executable; the helper launches it with `_electron.launch({ executablePath })` and `--lang=en-US`. A packaged app has no test hook, so these tests use real gestures and the accessible names of the toolbar, and read results the way a user or a file does:

- Linux: the **AppImage itself**, with `APPIMAGE_EXTRACT_AND_RUN=1` (no FUSE on the runner), under `xvfb-run -a`. If Playwright cannot start an AppImage that way, the fallback is `--appimage-extract` and the extracted `AppRun` binary; the `deb` is checked structurally (`dpkg-deb -I` and `-c`: control fields, the desktop entry, the executable, the notices), not installed.
- macOS: the executable inside the unpacked `.app` that electron-builder leaves next to the dmg. Windows: `win-unpacked/timetounfix.exe`. The installers (dmg, NSIS) are not run on CI.
- Tests (names are those of the spec scenarios): the package starts with its core (one window, `svg` drawn, choosing a palette tile and clicking the board creates a shape), nothing is loaded from the network, Save writes a file (native save panel stubbed through `electronApp.evaluate`, the file read and unzipped with `fflate`: manifest and document), the package names itself (`app.getName()`, `app.getVersion()` against `package.json`), the test launch setting is ignored (`TTUFX_E2E=1` set), no developer tools menu (`Menu.getApplicationMenu()`), notices present (files listed next to the executable and in resources; `THIRD_PARTY_NOTICES` fetched as text from the page).
- If a spec scenario needs a helper from `e2e-desktop/helpers/` (dialog stubs), it is imported, not copied.

### D11. The release

`release` runs `gh release create "$GITHUB_REF_NAME" --draft --verify-tag --generate-notes [--prerelease] <files>` (the `gh` CLI is on the runner, no third-party action, nothing to pin). The files are the dmgs, the NSIS setup, the AppImage, the deb and `SHA256SUMS.txt`. The release body opens with two lines: the builds are unsigned and a link to the README section. The release stays a draft: the owner reads it, tests an artifact and publishes by hand. A failed run leaves no release; re-running a tag run with an existing draft fails loudly (delete the draft first) rather than overwriting.

### D12. README

New root `README.md` (short): what the app is, how to install each package, the **unsigned builds** section, the license, where the docs are. The unsigned section covers macOS (Gatekeeper: "cannot be verified"; Sequoia and later: System Settings, Privacy and Security, "Open Anyway"; or `xattr -dr com.apple.quarantine "/Applications/unFIX board.app"`), Windows (SmartScreen: "More info", "Run anyway"), Linux (`chmod +x` the AppImage; `libfuse2t64` on Ubuntu 24.04; `sudo apt install ./file.deb`), how to verify a download with `SHA256SUMS.txt`, and says why: no signing certificate yet, which is also why there is no auto-update. A "Releasing" note gives the D3 procedure. Markdown-only edits run only the Guard check.

## Risks / Trade-offs

- [asar path or WASM read fails in the package] → the packaged smoke is the first thing written; `asarUnpack` fallback described in D5.
- [Windows is unproven (accelerators, `Ctrl+Y`, atomic rename, paths)] → the packaged smoke runs on a Windows runner at every release and dispatch; what it cannot prove (real keys, rename over an open file) goes to the owner's checks.
- [The macOS ad-hoc signed app does not open, or the quarantine bypass differs by macOS version] → README documents both bypasses; the owner's Mac check; dmg builds are not smoke-launched through Gatekeeper on CI.
- [Playwright cannot drive an AppImage] → extraction fallback (D10).
- [macOS or Windows runner flake blocks a release] → the draft is only created after all smokes pass; a re-run of the failed job is allowed for infrastructure failures only; a test defect is fixed (0009: no retries to hide flakiness).
- [The repository is private, so a Release is visible to collaborators only] → noted in the README and 0019; distributing to workshop participants waits for the public-repository decision (0004) or uses a manual share of the artifacts.
- [Cost] → macOS only on tags and dispatch; Linux smoke is 1x; revisit if the quota runs short.
- [The `pull_request` trigger of `package-smoke.yml` spends minutes on packaging-related pull requests] → narrow allow-list; droppable.
- [Unsigned x64 macOS build is never launched in CI] → documented; the owner may test it on an Intel Mac if one exists.

## Migration Plan

New files and one dependency move; no data migration. Order: the packaged smoke and the config first (tests fail, then pass on a local Linux-free dry run with `--dir` on this Mac), then workflows, then docs. Rollback: revert the pull request; nothing is published by merging (a release needs a tag and stays a draft). The first real release (`v0.1.0`) is the owner's call after the packaged-app checks.

## Open Questions

Answered by recommendation under the owner's delegation, to be confirmed in the report: D2 (appId, product name, noreply maintainer address), D4 (generated icon), D8 (lifecycle unchanged), D9 (`pull_request` trigger on packaging files), D10 (packaged smoke on macOS and Windows at release time, beyond the Linux-only smoke the brief asked for). Deferrable: Dependabot or Renovate for Electron, electron-builder and actions; Electron fuses; file association; code signing and auto-update; a macOS Intel smoke.

## Findings at apply (decisions made or measured while implementing)

- electron-builder `26.15.3` (the `latest` dist-tag; the `v26` tag already says 26.18.0). Recorded in 0019.
- **`asar` broke nothing**: no `asarUnpack`, no change to `main.ts`. But `electron/package.json` has to be in `files` (it makes the compiled shell CommonJS inside the archive).
- **`productName` in `package.json`**: without it `app.getName()` reported `timetounfix` (the spec scenario "The package names itself" failed first); it is also what the macOS application menu shows.
- **`executableName` only on Windows and Linux**: set at the top level it also renamed the macOS `.app` and its executable; the `.app` is now `unFIX board.app` (the smoke executable path on macOS is `Contents/MacOS/unFIX board`).
- **macOS notices**: the macOS Electron zip leaves `LICENSE` and `LICENSES.chromium.html` outside the app, so `mac.extraResources` adds them to `Contents/Resources` from `node_modules/electron/dist`, which exists only once Electron is installed: `npm run package` therefore has a `prepackage` step (`node node_modules/electron/install.js`, a no-op when present). D7 said no `prepackage` hook because it must not rebuild; this one only fetches the pinned Electron, which electron-builder would download anyway.
- **File names**: electron-builder names the AppImage `-linux-x86_64.AppImage` and the deb `-linux-amd64.deb` whatever `artifactName` says for `${arch}`; the README says so. `dmg.writeUpdateInfo` and `nsis.differentialPackage` are off (no block map, no `latest-*.yml`: no auto-update).
- **The spec said "dragged from the palette"; the palette arms a tool and a click on the board creates the shape**, so the scenario and the test say "chosen in the palette and placed on the board". A new board holds a demo document, so the test compares the shape count before and after.
- **Dispatch from a branch is impossible** until the workflow is on `main` (404 from `gh workflow run`). The dry run of task 4.3 was made through a temporary `push` trigger on the change's branch (removed before the merge); it ran the real `package.yml` on the three systems and produced the artifact `release-files` whose `SHA256SUMS.txt` verifies. No tag, no release.
- Packaging from `~/Documents` on a Mac with iCloud Drive fails in `codesign` (extended attributes) or on reads of evicted files: local builds go to `-c.directories.output=<folder outside iCloud>`. Not a CI matter.
- The `desktop` smoke test "a new window is not placed on top of the one that asked" failed on this Mac (two displays, unrelated to this change, `electron/` untouched, green on CI); noted for the owner, not changed here.
