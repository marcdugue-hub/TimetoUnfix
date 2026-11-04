# Proposal

## Why

The product is called **TimeToUnfix** (one word, that capitalisation), but the window titles, the menus, the installers and the docs still say "unFIX board", a name that also borrows a third party's mark. On macOS the process in the Dock, the menu bar, the application switcher and Activity Monitor is called "Electron" when the app is started with `npm run dev:desktop`. The owner decided on 2026-11-04 to fix both, everywhere, in one change (GitHub issue #126).

## What Changes

- The product name is **TimeToUnfix** in `package.json` (`productName`), `electron-builder.yml`, the window titles (`titleFor` of `electron/window.ts`, `applyTitle` of the web host), the application menu (the first menu, About, Hide, Quit: every label that carries the name), the Help dialog and its credits, the i18n dictionaries, the page title of `index.html`, the text of the `README.md` written inside a `.ttufx` archive, the installer and package file names, the README, `AGENTS.md`, the skills, `docs/`, the packaged smoke (`Contents/MacOS/unFIX board` becomes `Contents/MacOS/TimeToUnfix`), the packaging scripts and the workflows.
- The word "unFIX" stays wherever it names the organization model (unFIX terms, cards, norm). Only the product name changes.
- Kept as they are: the npm package name `timetounfix`, the app id `io.github.marcdugue-hub.timetounfix`, the `.ttufx` extension, the `app://` protocol.
- macOS: the application, which stays alive with no window (decisions 0019 and 0043), is always called TimeToUnfix in the Dock, the menu bar, the application switcher and Activity Monitor, in the packaged app and in development. The shell calls `app.setName` as early as possible; the development launch (`npm run dev:desktop`, `npm run test:desktop`) first patches the Electron bundle of `node_modules` with an idempotent script that tolerates a missing binary.
- Windows and Linux: the executable (`TimeToUnfix.exe`, `TimeToUnfix`), the installer, the AppImage, the deb and the desktop entry carry the new name.
- A unit test fails if the old name comes back in the sources, the shell, the docs, the README, `package.json` or `electron-builder.yml`.
- The decision record `docs/decisions/NNNN-app-name.md` (written in the apply step) records the name, the mechanism and the reading of the "stays as it is" rule for the existing decision records.
- **BREAKING** (file names only): the installers and packages are named `TimeToUnfix-<version>-<os>-<arch>.<ext>` instead of `timetounfix-...`, and the user data folder of the packaged app is named after the product, so a previous install loses its list of recent files once (no public release exists yet, `docs/open-questions.md`). No file format change: the format version stays 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `desktop-shell`: a new requirement "The application is called TimeToUnfix" (title of a window without a document, menu labels, the name of the process on macOS in the packaged app and in development); the two requirements that spell the title of a window ("The document title reaches the window title", "A modified window shows it in its title") now say TimeToUnfix.
- `desktop-packaging`: "The packaged app is the editor" reports the product name `TimeToUnfix`; new requirements "The package carries the product name" (executable, bundle, installer and package file names, document type name) and "The old product name does not come back" (a unit test).
- `help-dialog`: the credits of the application and of the drawings of the project are named "TimeToUnfix"; the dialog shows the version next to the product name.
- `i18n`: a new requirement "The product name is not translated" (the same name in French and English, in the dialog, the credits and the page title); the accessible name of the board no longer carries the old name.
- `document-file`: the `README.md` of the archive names the application TimeToUnfix.
- `document-properties`: the scenarios of the page title of the web build say TimeToUnfix.

`export` is not changed.

## Impact

- Code: `electron/main.ts`, `electron/window.ts`, `electron/handlers.ts` (file filter name), `electron/menu*.ts` (read `app.name`), `src/host/web.ts`, `src/app/help/{credits.ts,HelpDialog.tsx}`, `src/i18n/en.ts`, `index.html`, `crates/board-file/src/lib.rs` (README text), Rust crate descriptions and doc comments, `build/icon.svg`.
- Packaging and tooling: `package.json` (`productName`, scripts), `electron-builder.yml`, new `scripts/name-electron.mjs`, `.github/workflows/{package.yml,package-linux.yml}`, `e2e-packaged/`, the gate scripts of `.agents/skills/opencode-batch/` and `~/.cache/ttufx-batch/gate-pkg.sh`.
- Docs: `README.md`, `AGENTS.md`, the skills, `docs/` (not the existing decision records), `assets/pictos/`.
- Tests: the title and menu assertions of `src/host/web.test.ts`, `electron/*.test.ts`, `src/app/help/credits.test.ts`, `e2e/`, `e2e-desktop/` and `e2e-packaged/` change their expected text, with the reason in the commit message.
- No HostAdapter function is added or changed; no change to the document format; no new undo step (the change adds no user gesture).
