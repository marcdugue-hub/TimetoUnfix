# 0096 — `ttufx render`: the app draws what an agent built

- **Date**: 2026-11-27
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #200)
- **Change**: `agent-render` (issue #200, UI batch 2026-11-22), fourth change of the agent block,
  after `agent-commands` (0093), `agent-commands-board` (0094) and `agent-cli` (0095).
- **Builds on** decision 0095 (the command line), the export (`src/app/export/`), the PDF export
  printed by the shell (`presentation-pdf`), the desktop shell (0017, 0018) and the packaging (0019).

## Context

An agent that builds a diagram with `ttufx apply` cannot see it: `ttufx describe` gives a tree,
and the drawing (text measuring and layout, the SVG of every kind, the PNG and PDF export) lives in
the page. The owner decided that `ttufx render` delegates to the app executable in a headless render
mode, so that there is one drawing path.

## Decisions

1. **`ttufx render` checks everything the core knows before the app starts** (design D1): the usage
   (exactly one of `--page`, `--frame`, `--selection-of`, `--presentation`; `--out`; `--format
   png|svg|pdf`; `--scale 1|2|3|4`), the file (exit 3), the target (exit 1: `unknownPage`,
   `ambiguousPage`, `unknownFrame`, `ambiguousFrame`, `unknownElement`, `elementsOnSeveralPages`,
   `nothingToExport`, `noSlide`, with the pages and frames in the message), the folder of the output
   (exit 3, `unwritableOutput`). Then it finds the app and starts it. A new exit code 4: the app could
   not be found (`appNotFound`), started or could not render (`appFailed`).
2. **The request is one argument** `--render=<base64 of a JSON object>` with version 1, absolute
   paths, the resolved ids of the target, the format, and the scale and Background only when the run
   sets them (D2). The shell parses it with a pure function; anything malformed exits with 64 before
   any window.
3. **Finding the app** (D3): `--app`, else `TTUFX_APP`, else the app the binary ships in. A named
   path that does not exist is `appNotFound` and never falls through to another source. A checkout of
   the repository starts its own Electron on `electron/dist/main.js`; a `.app` bundle means its
   executable.
4. **The render mode is an instance of its own** (D4), not served by the running app: it takes no
   single-instance lock, no `open-file` or `second-instance` listener, no menu, no recent file, uses a
   temporary profile, on macOS the activation policy `prohibited` (no Dock icon, no menu bar), a
   hidden, unfocusable window kept out of the taskbar that paints while hidden, the same page, scheme,
   policy and locked navigation as the normal start, and a request filter that cancels every address
   but the page's own, `blob:` and `data:`. The document is handed to the page with its file name and
   bytes, never a path. A time limit of 120 seconds ends a run with 70. It works the same whether the
   app is open or not, and cannot reach, focus or change a window the user works in.
5. **The temporary profile is removed by the shell and, after the app ended, by `ttufx`.** Chromium
   writes into its profile while it shuts down (Local State, Preferences, Session Storage), after the
   last code of the shell has run, so a profile removed before `app.exit` comes back. `ttufx` starts the
   app with a temporary folder of its own (`TMPDIR`, `TEMP`, `TMP`), in which the shell makes its
   profile, and removes that folder once the app has ended. A render started without `ttufx` (the app
   with `--render=` by hand) may leave its profile in the system temporary folder, prefixed
   `ttufx-render-`.
6. **Two functions of the host adapter** (D5): `renderJob()` answers the job of a render window
   (target by ids, format, scale and Background the run sets) and `null` elsewhere and in the web
   build; `finishRender(result)` hands back the files, the pages of a PDF, or a failure code. The shell
   refuses a result from a window that is not a render window, or that breaks the limits of the export
   functions. The shell writes one file atomically at `--out` (no extension added, an existing file
   replaced), the slides of a PNG or SVG presentation into the folder `--out` as `slide-01`, ...
   (two digits, or the width of the count), and prints a PDF with the print path of the PDF export.
7. **One builder** (D6): `buildScope` of the gateway, factored out of the Export dialog's
   `exportFile` and `exportPdf`, builds the files of both: a page is the Whole drawing of that page, a
   frame the Frame scope, elements the Selection scope given by their ids (nothing is selected), the
   presentation the slides in the format of the job. The choices are those the dialog starts with
   (`initialChoices`), with the scale and the Background of the job over them. Nothing is recorded or
   saved. The desktop tests check that a rendered SVG, a rendered frame and every slide file are byte
   for byte the files of the dialog, and that a rendered PNG has every pixel of the dialog's.
8. **Statuses** (D7): 0 written, 64 malformed request, 65 document unreadable or refused, 66 target
   not in the document, 67 PNG too large, 68 nothing to export, 69 output not writable, 70 failed or
   time limit; `ttufx` maps them to 0, 4, 3, 1, 1, 1, 3, 4, and any other status to 4.

## Doubts for the owner

- **The scale 3.** The brief writes `--scale 1|2|3`, the dialog offers x1, x2 and x4. `ttufx` accepts
  1, 2, 3 and 4, so that the brief's command works and x4 is reachable; a scale of 3 goes through the
  same rasterizer. Keeping only the dialog's set changes one list.
- **The font in the identity fixture.** The command language sets no font, so the scenario of a
  Post-it in Lora writes its file with the test helpers of `.ttufx` instead of `ttufx apply`; the
  other fixtures are written with `ttufx new` and `ttufx apply`.

## Linux with no display

Tried during apply in a Linux arm64 container (the Playwright image `noble`, Electron 45 installed
in it, the built page and shell of this change mounted, a render request of a page holding a
Post-it, the Chromium sandbox switched off because the container forbids it):

| Launch | Result |
|---|---|
| no `DISPLAY` | exit 1 before the page: "Missing X server or $DISPLAY", no output |
| `--ozone-platform=headless`, no `DISPLAY` | exit 0, `page.png` written |
| `xvfb-run -a` | exit 0, `page.png` written, byte for byte the PNG of the headless run |

So `ttufx` adds `--ozone-platform=headless` on Linux when `DISPLAY` and `WAYLAND_DISPLAY` are both
unset or empty (a unit test of the switches it passes); with a display nothing is added. CI keeps
running the desktop suite and the packaged smoke under `xvfb-run -a`. Offscreen rendering
(`webPreferences.offscreen`) is not used: it changes how the page paints.

## Consequences

- A render costs a Chromium start (about a second) and a second profile for the life of the run.
- `ttufx` and the app ship together; a `--app` of a build without the render mode ignores the switch,
  opens a normal window and ends at the time limit of `ttufx` (180 seconds) with `appFailed`.
