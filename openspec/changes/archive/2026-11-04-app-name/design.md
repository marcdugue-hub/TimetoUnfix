# Design

## Context

- See `proposal.md` for the why. The product name is a string in about forty places, of three kinds: **the name shown to the user** (window titles, menu labels, Help dialog, credits, page title), **the name carried by an artifact** (`productName`, the bundle, the executables, the installer and package file names, the document type, the workflows, the gate scripts), and **the name written in prose** (README, `AGENTS.md`, the skills, `docs/`, comments, crate descriptions, the pictogram sources).
- `electron/window.ts` has `APP_TITLE` (the title of a window without a document, composed by `titleFor`); `src/host/web.ts` has its own `APP_TITLE` (the web page, composed by `applyTitle`). The two cannot share a module: the page never imports from `electron/` and `electron/` never imports from `src/` (`src/layering.test.ts`). `electron/menu.ts` already builds the menu from `app.name` (`appName`), and `menuTemplate` is a pure function with a test.
- Today `package.json` has `productName: "unFIX board"`. `electron .` takes `app.name` from it, but on macOS the **Dock label, the first menu, the application switcher and Activity Monitor read the `Info.plist` of the bundle that was started**, which for `npm run dev:desktop` is `node_modules/electron/dist/Electron.app` ("Electron"). `app.setName` changes `app.name` and the `userData` folder, not those labels. In a packaged build electron-builder writes the product name into the bundle (`CFBundleName`, `CFBundleDisplayName`, the executable and the helpers), so the packaged app only needs the right `productName`.
- The macOS application outlives its windows (decisions 0019, 0043), so its name is visible with no window: in the menu bar and in the Dock.
- Shell-dependent parts and the `HostAdapter`: **none is added or changed.** The title of a window already goes through `HostAdapter.setDocumentTitle` and `setDocumentModified`; the shell composes the final title with `titleFor`, the web host with `applyTitle`. The name itself is a constant on each side.
- Existing decision records (`docs/decisions/00NN-*.md`) are history: they say "unFIX board" because that was the name then. The brief keeps them as they are; this change leaves them untouched and writes its own record.

## Goals / Non-Goals

**Goals:**
- One spelling, `TimeToUnfix`, everywhere the product is named, and a unit test that keeps the old one out.
- On macOS the process is called TimeToUnfix in the packaged app and in development, with or without a window.
- Installers and executables named after the product on the three systems, and the smoke tests and workflows following.

**Non-Goals:**
- No change of the npm package name, the app id, the `.ttufx` extension, the `app://` protocol, the document format (version stays 1) or any `HostAdapter` function.
- No new icon, no signing, no notarization, no auto-update.
- No rename of "unFIX" where it names the organization model (cards, terms, norm, `unfix/`), and no edit of `unfix/`.
- No migration of the user data of an earlier install (see D8).
- No new user gesture, so no new undo step.

## Decisions

### D1. The constant: `TimeToUnfix`, one per side, kept honest by the guard test

`electron/window.ts` `APP_TITLE = 'TimeToUnfix'` is the single constant of the shell: `titleFor`, `app.setName` and the menu (through `app.name`, which `setName` has set) all read it. `src/host/web.ts` keeps its own `APP_TITLE = 'TimeToUnfix'` for the page, and `index.html` holds the same text in `<title>` for the page before the host speaks. Sharing one module is impossible under the layering rule; the guard test (D6) is what keeps the two from drifting back.

*Alternative:* a generated constant from `package.json` `productName`. Rejected: it adds a build step for a string that changes once, and the page would import JSON it does not otherwise need.

### D2. `app.setName` as the first statement of `main.ts` that runs

`app.setName(APP_TITLE)` runs at module load, before `requestSingleInstanceLock`, before `registerSchemesAsPrivileged` and long before `whenReady`, so that nothing reads `app.name` or `userData` under another name. A Vitest test on the text of `electron/main.ts` checks the order (a structural test, since `main.ts` cannot be imported without Electron). `package.json` `productName` and `electron-builder.yml` `productName` say the same thing for the packaged build; `setName` is what makes the unpackaged launch independent of how Electron resolved the name.

### D3. The development name on macOS: patch the Electron bundle, idempotently

The packaged app is named by electron-builder. For `npm run dev:desktop` (and `npm run test:desktop`, which starts the same binary) the label comes from `node_modules/electron/dist/Electron.app/Contents/Info.plist`. Choice made (the brief leaves it open): **a step `scripts/name-electron.ts` that writes `CFBundleName` and `CFBundleDisplayName` = `TimeToUnfix` into that plist**, run by `dev:desktop` and `test:desktop` before Electron starts (`npm run name:electron`, `node scripts/name-electron.ts`, like `release-tag.ts`).

- The pure part is `patchPlist(xml, name)`: it sets the two keys in the XML text (replacing the string that follows an existing key, adding the pair when the key is absent) and returns the text unchanged when both already hold the name. Idempotence is therefore a property of the function, tested without a Mac.
- `nameElectron({ root, platform, install })` does the I/O: nothing off macOS; if the plist is missing it calls `install` (the same `node node_modules/electron/install.js` that `prepackage` runs; it is a download, so it is wrapped in `try`), and if the plist is still missing it prints one line ("Electron is not downloaded yet: the name is applied at the next run") and returns, **exit code 0**; if the plist holds a binary property list (starts with `bplist`) it falls back to `plutil -replace` for the two keys. After a change it `touch`es the bundle so that LaunchServices re-reads its name.
- Nothing is written outside `node_modules/` (git-ignored), so no tracked file changes. `npm ci` restores the original bundle; the next `dev:desktop` patches it again.
- The ad-hoc signature of the downloaded Electron covers `Info.plist`. A run on a Mac (apply, task 3.4) confirms that the patched bundle starts; if macOS refused it, the step would re-sign with `codesign --force --sign -` (the same ad-hoc identity), which is the documented fallback, not the default.

*Alternatives considered:*
- **A named wrapper bundle**: copy `Electron.app` to a git-ignored `TimeToUnfix.app` and rename its executable and helpers. It leaves `node_modules` alone but copies about 250 MB, must rename the helper apps (Electron finds them from the executable name), and goes stale on every Electron upgrade. Heavier for the same label.
- **A shell wrapper script** named TimeToUnfix that execs Electron. The Dock and the menu bar read the bundle, not the script: no effect.
- **`electron-builder --dir` for every dev run.** Right name, but a package build (tens of seconds) on every launch kills the dev loop.
- **`app.dock` and `app.setName` alone.** `setName` does not change the label of the first menu or the Dock tooltip on macOS; `dock.setIcon` changes the icon only.

*Known limit:* the helper processes of an unpackaged Electron keep their `Electron Helper` names in Activity Monitor (they are children of the named application). The main process, the Dock, the menu bar and the application switcher read the patched bundle. Apply task 3.4 checks this on the Mac and writes the result in the decision record.

### D4. The packaged names

`electron-builder.yml`: `productName: TimeToUnfix`; `artifactName: ${productName}-${version}-${os}-${arch}.${ext}` (so `TimeToUnfix-0.1.0-mac-arm64.dmg`); `win.executableName: TimeToUnfix`, `linux.executableName: TimeToUnfix`; `fileAssociations` name and description `TimeToUnfix document`. electron-builder derives from the product name the bundle `TimeToUnfix.app` (executable `Contents/MacOS/TimeToUnfix`), the deb folder `/opt/TimeToUnfix`, the desktop entry `Name=` and the dmg title. The deb *package* name stays `timetounfix` (it comes from the npm name, which is kept). Windows: the per-user NSIS install folder follows the product name. The file filter of the native dialogs (`FILTERS` in `electron/handlers.ts`) is named TimeToUnfix.

`package.yml`, `package-linux.yml` and the checksum line follow: `release/mac-arm64/TimeToUnfix.app/Contents/MacOS/TimeToUnfix`, `release\win-unpacked\TimeToUnfix.exe`, `grep -E '/opt/TimeToUnfix/TimeToUnfix$'`, `sha256sum -- TimeToUnfix-*`. The same paths are updated in `AGENTS.md`, the `opencode-batch` skill (`SKILL.md`, `scripts/gate.sh`), `e2e-packaged/helpers/app.ts` and, outside the repository, `~/.cache/ttufx-batch/gate-pkg.sh`: the apply step edits that file too when it exists and says so in its report.

*Alternative:* keep lowercase file names (`timetounfix-...`). Rejected: the brief asks for installer and package file names after the product.

### D5. The reading of "stays as it is"

The brief says `rg -i "unfix board"` returns nothing except in archived OpenSpec changes and the decision records. Read as: **`openspec/changes/archive/**` and the existing `docs/decisions/00NN-*.md` are not edited.** The index row of the new record in `docs/decisions/README.md` and the new record itself say "TimeToUnfix" and name the old name only in the sentence that explains the change (so the record is excluded from the guard like the others). The main specs under `openspec/specs/` are updated by the deltas of this change when it is archived, not by hand. `docs/open-questions.md` line 172 is rewritten (the placeholder question is now about the new name being a placeholder or not; the apply step keeps the owner's open point and only changes the spelling).

### D6. The guard test

`scripts/old-name.ts` exports `findOldName(root, paths)` (reads the files, returns `{ file, line }` for each case-insensitive match of the old name, as a regular expression built from two pieces so that the test file does not hold the literal), and `scripts/old-name.test.ts` runs it on the repository paths of the spec (everything except `node_modules`, `dist`, `electron/dist`, `release`, `src/core-pkg`, `target`, `openspec/`, `docs/decisions/`, `.git`, binary files) and on a temporary folder for the second scenario. `npm run test:unit` already includes `scripts/**/*.test.ts`. A match message names the file and the line, so a regression is found at once. The word "unFIX" alone and `TimeToUnfix` do not match.

### D7. The board label

`board.label` (the accessible name of the board surface, `BoardPage.tsx`) was the only dictionary entry holding the old name, and it names the drawing area, not the product. To empty `rg` without losing the unFIX word (which names the model), English becomes `unFIX diagram` and French stays `Tableau unFIX`. No test reads this name today (the board is found by its test id), so nothing else moves. The product name itself is not a dictionary key: it is the same in both languages (spec `i18n`), written by `APP_TITLE`, `credits.ts` and `HelpDialog.tsx`.

### D8. User data of an earlier install

`app.setName` and the new `productName` move the user data folder from `unFIX board` to `TimeToUnfix` (Application Support, `%APPDATA%`, `~/.config`), which holds `recent-files.json` and the single-instance lock. An earlier install therefore sees an empty Open Recent list once. No public release exists (`docs/open-questions.md`: "Before a public release"), so there is no migration code; the decision record states it. *Alternative:* `app.setPath('userData', …/unFIX board)` to keep the folder: rejected, it would keep the old name on the disk of every user forever.

### D9. Where each scenario is tested

| Scenario family | Test |
|---|---|
| `titleFor`, `applyTitle` composed with the new name | Vitest `electron/window.test.ts`, `src/host/web.test.ts` |
| Page title of the web build, initial and after Properties | Playwright `e2e/document-properties.spec.ts` (and the other e2e files that spell the title) |
| App reports its name, window title, first menu on macOS | Playwright desktop `e2e-desktop/product-name.spec.ts` and the title assertions of the existing desktop specs |
| Menu labels carry the name (`app.name` replaced) | Vitest `electron/menu-template.test.ts` |
| `setName` runs first | Vitest `electron/main.test.ts` (structural) |
| Naming step: patch, idempotence, absent binary, other systems | Vitest `scripts/name-electron.test.ts` |
| The system names the development launch | Playwright desktop, macOS only (`lsappinfo`) |
| Credits, version line | Vitest `src/app/help/credits.test.ts`, Playwright `e2e/help-dialog.spec.ts` |
| Same name in both languages, board label | Playwright `e2e/i18n.spec.ts` |
| README of the archive | `cargo test` (codec) and Playwright `e2e/document-file.spec.ts` |
| Executable, installers, deb, document type | Vitest `electron/associations.test.ts` and `scripts/packaging.test.ts` on the configuration and the workflows; the packaged smoke `npm run test:packaged` on a real package |
| The old name does not return | Vitest `scripts/old-name.test.ts` |

## Risks / Trade-offs

- [The patched `Info.plist` could be refused by macOS because of the signature] → the apply step runs the real dev launch on the Mac; ad-hoc re-signing is the documented fallback (D3).
- [`npm ci` or an Electron upgrade restores the original bundle] → the step is part of `dev:desktop` and `test:desktop` and runs every time; it is idempotent and cheap.
- [Activity Monitor may still list `Electron Helper` for child processes in development] → documented limit (D3); the packaged app has `TimeToUnfix Helper`.
- [Capitalised executable and folder names on Linux (`/opt/TimeToUnfix/TimeToUnfix`)] → what the brief asks; electron-builder handles the case; the Linux packaging job greps the path.
- [Existing tests change their expected text, which looks like "editing a test to make it pass"] → each is a legitimate change of the spec; it is committed as a `test` commit that fails first, with the reason in the message.
- [The guard test reads many files] → plain `readFileSync` over a few hundred small files; well under a second.
- [A bundle name with no space is also safer for shell scripts] → the gate and the workflows no longer need quoted paths; the apply step still quotes them.

## Migration Plan

1. Land the change on `change/app-name`; CI runs the usual jobs and `package-smoke.yml` (packaging files change).
2. Run `gate.sh --pkg` on the Mac (touchy change): the package builds as `TimeToUnfix.app`, the packaged smoke passes from `Contents/MacOS/TimeToUnfix`.
3. Rollback is a revert of the merge; no data or file format moves (D8 aside), so nothing else has to be undone.
4. After merge, the owner may delete the old `unFIX board` user data folder by hand.

## Open Questions

- Whether the final public name should differ from the working name `TimeToUnfix` is the owner's question in `docs/open-questions.md`; it does not change this design (a later rename is the same change again, now with a guard test).
