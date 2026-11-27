# Proposal

## Why

An agent that builds a diagram with `ttufx apply` cannot see what it built: `ttufx describe` gives a tree, not a picture, and the drawing (text measuring and layout, the SVG of every kind, the PNG and PDF export) lives in the page, not in the core. The owner decided (issue #200, 2026-11-22) that `ttufx render` gives the agent the same picture the Export dialog gives, by delegating to the app executable in a headless render mode, so that there is one drawing path and no second renderer to keep in step.

## What Changes

- A new subcommand `ttufx render <file> (--page <number|name> | --frame <name|id> | --selection-of <ids> | --presentation) [--format png|svg|pdf] [--scale 1|2|3|4] [--no-background] [--app <path>] --out <path> [--json]`. It checks the file and resolves the target with the core before anything else (a missing file, an unknown page, frame or element give a clear error and a non-zero exit without starting the app), finds the app (`--app`, else `TTUFX_APP`, else the app the binary ships in, else a clear error saying how to set it), starts it in render mode and passes on its result as an exit code and a text or JSON report.
- A page in PNG or SVG gives one file; a frame or a selection gives one file; any target in PDF gives one PDF (the presentation: one page per slide); the presentation in PNG or SVG gives one file per slide, `slide-01.png`, `slide-02.png`, ..., in the folder `--out`.
- The choices are those of the Export dialog: the scale and the Background start from the choices the document records, else x2 and on, and the Grid from the dialog's starting value; `--scale` and `--no-background` override them. The format is PNG unless `--format` says otherwise.
- A new exit code 4 of `ttufx`: the app could not be found, could not be started, or failed to render.
- The app gets a render mode, `TimeToUnfix --render=<request>`: a short-lived instance of its own that does not take the single-instance lock (so it works while the app is open and never reaches the running instance), uses a temporary profile it removes at exit, shows no window, no Dock icon and no taskbar entry, has no menu, records no recent file, loads only the given document, refuses every network request, builds the files with the existing export code of the page, writes only `--out`, and exits with a documented status.
- The host adapter gains two functions for the render window: one that gives the page its render job (no path in it; `null` in every other window) and one that hands back the files or the pages of the PDF it built, or the reason it could not. The shell writes the files and prints the PDF with the print path the PDF export already uses.
- The page builds the files of a render with the same builder as the Export dialog (the snapshots and `buildFromSnapshot` of `src/app/export/`), so that a rendered SVG is byte for byte the SVG the dialog gives for the same scope and choices, and a rendered PNG has its size and its pixels.
- The packaged smoke runs `bin/ttufx render` of the package on a small file, with no `--app` and no `TTUFX_APP`, while the app is open.

## Capabilities

### New Capabilities

None: rendering is a subcommand of `agent-cli`, the render mode a part of `desktop-shell`.

### Modified Capabilities

- `agent-cli`: the subcommand `render` (its usage, the resolution of the target, the defaults of the Export dialog, the outputs, how the app is found), the eighth subcommand in the help, and the exit code 4.
- `export`: a render builds its files with the builder of the Export dialog, so that they are the files the dialog gives for the same scope and choices; the presentation in PNG or SVG, one file per slide.
- `desktop-shell`: the render mode of the app (its own instance, hidden, no lock, temporary profile, no network, writes only `--out`, exit statuses) and the two functions of the host adapter that carry the job and the result.
- `desktop-packaging`: the packaged command-line tool renders with the app it ships in.

## Impact

- `crates/board-cli`: `render` (parsing, target resolution with `board-core` and `board-io`, app discovery, the request, spawning the app, mapping its exit status), its help, the exit code 4; tests in `crates/board-cli/tests/render.rs` with a fake app on Unix.
- `electron/`: `render.ts` (pure: the request, the window options, the request filter, the exit statuses, the names of the slide files) and the render branch of `main.ts`; `ipc.ts`, `preload.ts` and `handlers.ts` for the two new functions.
- `src/host/` (`HostAdapter`, the web and the Electron hosts), `src/app/board/gateway.ts` (one builder shared by the dialog and the render), a render runner in `src/app/render/`, `src/app/BoardPage.tsx`.
- Tests: `e2e-desktop/render.spec.ts` (with a helper that builds `ttufx`), `e2e-packaged/cli.spec.ts`, Vitest for the pure parts, the preload's list of functions.
- Docs: `README.md` (`ttufx render`, Linux under `xvfb-run -a`), a decision record. No change to the file format, the core's rules, the CSP of the page, or any user gesture of the board.
