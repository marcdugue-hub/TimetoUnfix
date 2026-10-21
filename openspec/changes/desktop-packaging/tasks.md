# Tasks

## 1. Version and tag check (pure logic, tests first)

- [x] 1.1 Write the failing Vitest test `scripts/release-tag.test.ts` named after the spec ("A release is built from a version tag › The tag and the version agree / The tag and the version disagree / A pre-release tag"), and watch it fail; add `scripts/**/*.test.ts` to the Vitest `include` and `scripts` to `tsconfig.json`
- [x] 1.2 Implement `scripts/release-tag.ts` (check function, a CLI entry that prints both versions on failure and writes `prerelease=true|false` to `$GITHUB_OUTPUT`); verify `npm run test:unit` passes and `node scripts/release-tag.ts v0.0.0` passes locally

## 2. Packaged smoke tests (written before the config makes them pass)

- [x] 2.1 Add `playwright.packaged.config.ts`, the helper `e2e-packaged/helpers/app.ts` (`TTUFX_APP`, `--lang=en-US`, `APPIMAGE_EXTRACT_AND_RUN=1` for an AppImage, dialog stub imported from `e2e-desktop/helpers/`) and the script `test:packaged`; verify `npx playwright test --project=chromium --list` still never lists these files and `npm run typecheck` is green
- [x] 2.2 Write the failing tests, named "<Requirement> › <Scenario>" as in the spec: "The packaged app is the editor" (starts with its core and choosing a palette tile and clicking the board creates a shape (the palette arms a tool, it has no drag); nothing is loaded from the network; Save writes a file from the package, read back with `fflate`; names itself, name and `package.json` version), "A packaged build has no test hook and no developer tools" (both scenarios, the app started with `TTUFX_E2E=1`), "The package carries the license notices" (both scenarios: files listed next to the executable and in resources, `THIRD_PARTY_NOTICES` fetched as text from the page). Verify they fail with no package (clear error naming `TTUFX_APP`)

## 3. Packaging configuration

- [ ] 3.1 Add `electron-builder` at the latest stable version, pinned exactly (record the version); move the bundled libraries (`react`, `react-dom`, `@tiptap/*`) to `devDependencies`; set `version` to `0.1.0` and add `description`, `author`, `homepage` to `package.json`; verify `npm ci`, `npm run build` and `npm run test:unit` still pass
- [ ] 3.2 Draw `build/icon.svg` and add `scripts/make-icon.mjs`; generate `build/icon.png` (1024 x 1024); verify the PNG is committed, under 1 MB, and the script is the only thing that writes it
- [ ] 3.3 Write `electron-builder.yml` per D1, D2, D5, D6 (appId, product name, artifact name, `files`, `asar`, `extraResources` for the two license files, mac ad-hoc `identity: "-"`, dmg x64 and arm64, NSIS per-user, AppImage and deb with the noreply maintainer), `release/` in `.gitignore` and `biome.json` ignores, and the scripts `package` (no rebuild) and `test:packaged`; verify `npm run lint` and `npm run typecheck` pass
- [ ] 3.4 Package for this Mac without installers (`npm run package -- --mac --dir`) from a built `dist/` and run the packaged smoke on it (`TTUFX_APP=<the .app executable> npm run test:packaged`): verify every packaged test passes, or fix what the asar broke (`PAGE_ROOT`, WASM read; `asarUnpack` fallback of D5) with a Vitest or smoke test first
- [ ] 3.5 Measure on this Mac and record for decision 0019: the notices present in the macOS bundle (add `extraResources` for `LICENSE.electron.txt` and `LICENSES.chromium.html` if absent), the ad-hoc signature (`codesign -dv`), the size of the `dmg` build (`npm run package -- --mac`), and whether the app opens from the dmg with the quarantine attribute set by hand (`xattr -w com.apple.quarantine`)

## 4. Workflows

- [ ] 4.1 Write `.github/workflows/package-linux.yml` (reusable): `build` job (Rust, `npm run build`, `npm run build:electron`, artifact `app-build`), `package-linux` job (no Rust: `npm ci`, download `app-build`, AppImage and deb, `dpkg-deb -I/-c` structural check of the deb), Linux packaged smoke (`APPIMAGE_EXTRACT_AND_RUN=1`, `xvfb-run -a npm run test:packaged`, extraction fallback if Playwright cannot start the AppImage), artifact upload with 7 days retention, traces on failure; verify with `actionlint` if available, else by the pull request run
- [ ] 4.2 Write `.github/workflows/package-smoke.yml` (calls 4.1; `push` to `main` with the e2e deny-list plus the other workflow files; `pull_request` on the packaging allow-list of D9) and verify the pull request of this change triggers it and it is green
- [ ] 4.3 Write `.github/workflows/package.yml` (tags `v*` and `workflow_dispatch`; tag check job, call 4.1, `package-mac` and `package-windows` with the unpacked-app smoke, `collect` with `SHA256SUMS.txt` written and verified with `sha256sum --check`, `release` as a draft with `gh release create --draft --verify-tag --generate-notes`, `--prerelease` from the check output, `contents: write` on that job only); verify that a `workflow_dispatch` run from the branch (`gh workflow run package.yml --ref change/desktop-packaging`) is green on the three systems and its `release-files` artifact holds the installers and a verifying `SHA256SUMS.txt` ("A release lists the checksum of every file › The checksums verify")
- [ ] 4.4 Read the billed minutes of the first `main`-style smoke and of the dispatch run (`gh run view --json jobs`) and record them in decision 0019; check that the two Windows notices and the macOS notices are in the packages ("The package carries the license notices" in CI)

## 5. Docs and decisions

- [ ] 5.1 Write the root `README.md` (D12): install per system, the unsigned-build section with the Gatekeeper and SmartScreen steps and the checksum check, the private-repository note, the "Releasing" procedure of D3; verify the steps against the real artifacts of 4.3 where possible
- [ ] 5.2 Write decision 0019 (packaging: identity, targets, ad-hoc signing, asar finding, notices, build once, workflows, release flow, macOS lifecycle kept, measured sizes and minutes, carried risks, "To check by the owner" list: dmg opens after the bypass on Apple silicon and Intel, NSIS install and uninstall and SmartScreen, AppImage and deb on a desktop Linux, Windows keys and Save over an open file); add the "Amendment: packaging workflows" section to 0009; status notes in 0017 ("Packaged app" and "Unsigned builds" risks answered) and 0018 (lifecycle decided); update `docs/decisions/README.md` and `docs/open-questions.md` (lifecycle answered; signing, auto-update, file association, fuses, Dependabot or Renovate still open)
- [ ] 5.3 Update `AGENTS.md` commands (`npm run package`, `npm run test:packaged`, the release procedure in one line, workflow names) and the "Where things are" line if needed; verify `npm run lint` is green
- [ ] 5.4 Undo and redo impact: none, no gesture is added; confirm the existing undo/redo e2e (web Chromium) and desktop smoke still pass unchanged

## 6. Before the pull request

- [ ] 6.1 Run the full local checks: `npm run lint`, `npm run lint:rust`, `npm run build`, `npm run test:unit`, `npm run test:core`, `npx playwright test --project=chromium`, `npm run test:desktop`, and `npm run test:packaged` on the local `--dir` package; verify all green
- [ ] 6.2 Owner checkpoint (stays unchecked, reported at the end, like 7.5 of electron-spike): the "To check by the owner" list of decision 0019 on a Mac, a Windows machine and a Linux desktop
