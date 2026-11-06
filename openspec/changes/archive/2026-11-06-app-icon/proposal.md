# Proposal

## Why

The icon of the application is still the placeholder drawn for the first packaging change (a rounded square, a ring and a disc, decision 0019), and the docs say so in several places. The owner chose the final artwork on 2026-11-04 (issue #133): option C, **the bars over the Base**, the silhouette of an unFIX Base-level diagram (Governance on top, two Value Streams, Platform at the bottom, all overhanging the Base circle: rule L3 of `unfix/02-lire-le-schema.md`) on a deep indigo rounded-square tile. It is original work, with the Crew colors of the visual norm (V2). This change puts it everywhere the application shows an icon and removes the placeholder remarks.

## What Changes

- **The artwork**: `build/icon.svg` becomes the owner's SVG, exactly (1024 by 1024, rounded square 824 by 824 with a 100-unit margin). It is the single source of truth.
- **Generated files, by one rerunnable script** (`npm run build:icon`, built on the Chromium that Playwright already provides plus a small in-repo writer for the two container formats; no new dependency): `build/icon.png` (1024 by 1024), the macOS `build/icon.icns`, the Windows `build/icon.ico` (16, 32, 48, 64, 128, 256) and the PNG set Linux needs (`build/icons/<n>x<n>.png`, 16 to 1024). The files are committed (all well under 20 MB); running the script twice changes nothing.
- **Where the icon shows**: the packages of the three systems (explicit `icon` keys in `electron-builder.yml`; the icon file also travels in the package as a resource), the window icon on Linux and Windows (`BrowserWindow` option, given by the shell), the Dock icon of the unpackaged app on macOS (`app.dock.setIcon`), the favicon of the web build (`index.html`). The Help dialog shows no icon today and gets none.
- **Docs**: the origin and license of the artwork go in `assets/README.md` (original work of the project, same license as the code); every "placeholder icon" remark is removed from the docs (`docs/open-questions.md`, the follow-ups of decision 0019, the comment of `build/icon.svg`); a new decision record (written at apply, next free number) says so and adds the line to 0019's follow-ups without rewriting 0019.
- No user gesture, no menu entry, no dictionary key, no change to the page, the core, the file format or the Content Security Policy.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `desktop-packaging`: two added requirements. "The application has its own icon" (the artwork, the generated files and their sizes, the rerunnable generation, the recorded origin) and "The icon is shown where the application shows one" (the package of each system, the window of Linux and Windows, the Dock in development, the favicon).

## Impact

- Files: `build/icon.svg` (replaced), `build/icon.png`, `build/icon.icns`, `build/icon.ico`, `build/icons/*.png` (generated), `scripts/make-icon.mjs` (extended, the existing script), a new pure module for the container writers and the test of it, `package.json` (`build:icon`), `electron-builder.yml` (`icon` keys, resource), `electron/main.ts` and a new `electron/icon.ts` (window icon, Dock icon), `index.html` and `vite.config.ts` (favicon), `assets/README.md`, `docs/open-questions.md`, `docs/decisions/` (new record, index row, note in 0019).
- Tests: Vitest for the container writers and the shipped files, a Playwright spec for the favicon and for the idempotence of `npm run build:icon`, the packaged smoke for the icon files and the icon the window is given.
- Touchy (packaging and icons): the gate runs with `--pkg`.
