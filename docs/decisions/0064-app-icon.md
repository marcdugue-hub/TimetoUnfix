# 0064 — The application has its own icon: the bars over the Base

- **Date**: 2026-11-06
- **Status**: Accepted (owner's brief of issue #133, option C chosen on 2026-11-04)
- **Change**: `app-icon` (issue #133)
- **Builds on** 0019 (desktop packaging) and 0043 (the file association uses the icon of the
  application); **settles** the icon bullet of the follow-ups of 0019

## Context

The icon was a placeholder mark (rounded square, ring and disc) that electron-builder turned into
the platform files by itself. The owner chose a real artwork, option C, "the bars over the Base":
the silhouette of the unFIX diagram, with Governance, two Value Streams and Platform overhanging
the Base circle (rule L3 of `unfix/02-lire-le-schema.md`) in the Crew colors of the visual norm (V2).

## Decisions

1. **The artwork is original and `build/icon.svg` is its only source.** The SVG of the brief is
   committed byte for byte (1024 by 1024, an indigo tile of 824 at a margin of 100, the ring, four
   bars). It uses no unFIX logo, no pictogram of `assets/pictos/` and no Microsoft Office icon. Its
   origin and license (original work of the project, `MIT OR Apache-2.0` like the code) are a row
   of `assets/README.md`. A Vitest test pins its content.
2. **One script regenerates everything, with no new dependency.** `npm run build:icon`
   (`scripts/build-icon.ts`, which replaces `scripts/make-icon.mjs`) renders the SVG once per size
   (16 to 1024) with the Chromium of `@playwright/test`, transparent corners, and writes
   `build/icon.png`, `build/icons/<n>x<n>.png`, `build/icon.ico` (16, 32, 48, 64, 128, 256) and
   `build/icon.icns` (`icp4` to `ic14`). The two containers take PNG-compressed images, so
   `scripts/icon-files.ts` only concatenates headers and PNG bytes (`buildIco`, `buildIcns`,
   `pngSize`; unit-tested without a browser). `sharp` and `png2icons` were rejected (a new
   dependency, a native module for `sharp`), `iconutil` and ImageMagick too (macOS only or not on CI).
   Node runs the `.ts` script directly (as `name-electron.ts`), so `tsconfig.json` gains
   `allowImportingTsExtensions`.
3. **Idempotence by determinism.** A file is written only when its bytes differ, and the writers add
   no timestamp. The test (`e2e/icon-build.spec.ts`, Playwright because the unit job has no
   Chromium) runs the script twice and compares a SHA-256 per file of `build/`, not against the
   committed files: antialiasing may differ across machines, so the committed set is a snapshot of
   the owner's Mac, regenerated on purpose.
4. **The package names its files.** `mac.icon: build/icon.icns`, `win.icon: build/icon.ico`,
   `linux.icon: build/icons`, so that what ships is what is committed, and `build/icon.png` travels
   as the resource `icon.png` (outside the asar, a real file for `nativeImage` and the window
   server). If electron-builder were to refuse the folder form on Linux (CI `package-smoke.yml`
   builds the deb and the AppImage and is the proof), the fallback is `linux.icon: build/icon.png`.
5. **The window and the Dock belong to the shell.** `electron/icon.ts` holds `windowIcon`,
   `dockIconPath` and `applyDockIcon`, pure and unit-tested. Every window opened on Linux and
   Windows gets the icon (the resource in a package, `build/icon.png` unpackaged); a macOS window
   has none; the Dock icon is set on macOS only when the application is not packaged (a package
   takes its bundle's icon). Nothing goes through the `HostAdapter`. The Help dialog still shows no
   image.
6. **What can be observed.** Electron has no getter for the icon of a window or of the Dock, so the
   unit tests check the options the shell builds (with a fake `dock`), and the packaged smoke checks
   that the package holds `icon.png` and loads it as a non-empty 1024 by 1024 image, and on macOS
   that `CFBundleIconFile` names an `.icns` that exists in `Contents/Resources`. The window test of
   the smoke is skipped on macOS (no window icon there) and runs on the Linux and Windows jobs.
7. **The favicon is the SVG of `build/`.** `index.html` declares
   `<link rel="icon" type="image/svg+xml" href="/build/icon.svg">`; Vite resolves it in dev and
   emits `dist/assets/icon-<hash>.svg` in the build, so no plugin and no copy in `public/`.
   Under `app://` it is covered by `img-src 'self'`: the policy is unchanged (the packaged smoke
   compares the string). No PNG or ICO fallback: Safari is not supported.
8. **The icon is no longer a placeholder.** The remarks are removed from `docs/open-questions.md`
   (the product name and the app id stay in the placeholder lists) and the icon bullet of the
   follow-ups of 0019 points here; the rest of 0019 is not rewritten (its Icon line records history).

## Consequences

- One artwork and one command; the icon files change only when `build/icon.svg` does.
- `build/` now holds about 330 KB of generated binaries, far under the 20 MB rule.
- The `.ttufx` association keeps the application icon (0043): no document icon of its own.

## To check by the owner

- `npm run dev:desktop` on a Mac: the Dock shows the new icon.
- The dmg (drag to Applications), the Finder and Launchpad icons, a `.ttufx` file in Finder.
- The Windows installer and the taskbar, the AppImage and the deb on Linux (window, application
  menu): none of these can be seen from the Mac that built the change.
