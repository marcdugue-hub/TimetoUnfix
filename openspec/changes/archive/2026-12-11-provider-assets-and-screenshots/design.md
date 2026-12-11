## Context

Issue #336, follow-up of `themed-sign-in-screens` (decision 0137, PR #327). Observed state on `main` (2169de0f):

- `src/app/account/ProviderMark.tsx` draws the old four-colour Google "G" (`#EA4335`, `#4285F4`, `#FBBC05`, `#34A853`, viewBox 48) and the four Microsoft squares as inline SVG written by hand; `assets/brands/google-g.svg` and `microsoft.svg` hold the same hand-written drawings. Their SHA-256 differ from the official files (`480ad5a7…` and `5759f7c0…`).
- The official files were downloaded while writing this design (2026-12-11): the Google pack `signin-assets.zip`, file `Android + Web/SVG/Light/Theme=Light, Show text=No, Shape=Square, Platform=Android+Web.svg`, 10 791 bytes, SHA-256 `6587b180203a99da15c0a041018e15c94ffd9556c4b9855bdc69806081a93791`; Microsoft's `ms-symbollockup_mssymbol_19.svg`, SHA-256 `929f48f88c8ca7f3f5d294be47ec4caf51acc28ac25340c19a903125d7ecd84a` (same four squares as ours, other attribute order, lower-case colours, a `<title>`).
- The Google file is not a bare "G": it is the whole 40×40 icon button, a white rounded square with a 1px `#747775` frame, and the gradient "G" (20×20 at 10,10) drawn as a mask over a Figma `foreignObject` conic gradient and blurred ellipses (`#3186FF`, `#FF4641`, `#FF5B8B`). It cannot be inlined into React without editing it (ids, `foreignObject`, `style` attributes).
- `src/app/theme/providers.css` (imported by `src/app/main.tsx`, so in every build) sets `500 14px/20px Roboto, Arial, sans-serif` and `600 15px "Segoe UI", system-ui, sans-serif`; no `@font-face` for either. The four text fonts are self-hosted from `@fontsource/*` in `src/app/text/fonts.css` (Latin woff2 only, exact versions pinned in `package.json`).
- `@fontsource/roboto` 5.3.1 is OFL-1.1. Selawik: no npm package; the GitHub release `1.01` (`Selawik_Release.zip`) holds `selawksb.woff2` (Semibold, 14 896 bytes); `LICENSE.txt` of the repository is the SIL OFL 1.1 with the reserved font name "Selawik".
- The page CSP (`crates/board-server/src/lib.rs`, `deploy/Caddyfile`) already has `font-src 'self' data:`. The board-server serves `dist/` with `tower_http::ServeDir` (type from the extension: `font/woff2`).
- Online e2e tests start their own fake provider and signed-in server (`e2e/helpers/auth.ts`: `startFake`, `startSignedIn(fake, owners, extra)`), on the page built by `e2e/online-client/start-served.sh` (a `webServer` of `playwright.config.ts`); a theme is a `theme_dir = …` line of `extra` (`e2e/server-theme.spec.ts`). `deploy/theme/` holds the example theme (`theme.css`, `theme.json`, `logo.svg`).
- The Licenses tab reads `src/app/help/credits.ts` (eight credits), checked by `credits.test.ts` against `package.json` and `assets/README.md`.

## Goals / Non-Goals

**Goals:** official provider files byte for byte, drawn by the page; both button fonts self-hosted and proven loaded; the two fonts credited; a screenshot command for review, with the six screens of the themed online pages.

**Non-Goals:** dark variants of the buttons (#332), the "More" menu (#333), the header (#334), privacy cards (#335); visual regression (pictures are looked at, never compared); running the screenshots in CI; any change to the server, the core, the document, the history, i18n or the token contract.

## Decisions

### D1. The page draws the official files as images, unmodified (decision 0140)

`ProviderMark` renders an `<img alt="" aria-hidden="true">` whose `src` is the Vite URL of `assets/brands/<file>.svg`, imported with `?no-inline` so that Vite never rewrites the file into a minified `data:` URI (Vite inlines small assets and rewrites SVG when it does): the browser receives the file's exact bytes. `data-testid="provider-mark-google|microsoft"` stays on the outer element (the existing e2e helper reads `aria-hidden` and the position there). Alternative rejected: inlining the official paths in TSX (the brief's example): the Google file would have to be edited (Figma `foreignObject`, ids, `style`), which breaks "unmodified", and two copies could drift. CSP: `img-src 'self'` already allows it.

Google: the file is the whole 40×40 icon button; the page shows its central 20×20 window (a `span` of 20×20 with `overflow: hidden` holding the `img` at 40×40, offset −10px), which holds the "G" alone on white, the size the guidelines give for the "G" on a 40px button. The file itself is untouched. The window gets `mix-blend-mode: multiply` so that its white does not show as a white square on the `#F2F2F2` hover background (white × grey = the grey; the "G" is unchanged on white). Microsoft: the `img` at its own 21×21.

Choice recorded: the "Show text=No" Light **Square** file (the Pill differs only in the frame, which the window hides).

### D2. The brand files and their proof

`assets/brands/google-g.svg` and `microsoft.svg` are replaced by the downloaded files, byte for byte (same names, so no path changes). `assets/brands/README.md` gives for each: source URL (the zip and the path inside it for Google), date read 2026-12-11, SHA-256, terms of use (unchanged text, plus "the Google file is the icon button of the pack; the page shows the 'G' of it"). Vitest `src/app/account/brands.test.ts` reads both files, checks their SHA-256 against the constants of the spec and against the values written in the README, and checks the official colours (gradient "G" present, old four-colour "G" absent; the four Microsoft colours). The e2e scenarios read the `src` of each mark, fetch it with `page.request` and compare the bytes with the file on disk, and check the rendered size (20×20, 21×21).

### D3. Roboto from `@fontsource/roboto`, Selawik self-hosted (decision 0140)

- `@fontsource/roboto` pinned to `5.3.1` next to the other `@fontsource/*` (choice recorded at apply: they are in `devDependencies`, Vite bundles the files, so Roboto goes there too). One `@font-face` in `providers.css`: family `"Roboto"`, weight 500, normal, `font-display: swap`, `src: url("../../../node_modules/@fontsource/roboto/files/roboto-latin-500-normal.woff2") format("woff2")`. No `local()`: a declared face shadows an installed Roboto, so every visitor gets the same file.
- `assets/fonts/selawik/selawksb.woff2` (the release file as is), `LICENSE.txt` (the repository's licence as is) and a short `README.md` (source, release 1.01, date read, SHA-256). `@font-face` family `"Selawik"`, weight 600, `src: url("../../../assets/fonts/selawik/selawksb.woff2") format("woff2")`. Only the woff2 ships (Chromium main target; Firefox and WebKit read woff2 too).
- Stacks: Google `500 14px/20px Roboto, Arial, sans-serif` (unchanged); Microsoft `600 15px Selawik, "Segoe UI", system-ui, sans-serif` (Selawik first, so that every system shows the same face; Segoe UI stays as a fallback if the file fails).
- `font-display: swap` (not `block` as the board fonts): a sign-in label has no measure to protect.
- Vite emits both files into `dist/assets/` with a hashed name; they are fetched only when a sign-in button is drawn. The desktop package carries them (the page build is shared) but never requests them: nothing to change in `electron-builder.yml` or the desktop CSP.
- Choice recorded at apply: the brief asks that "the licence notices list both fonts". Besides the two credits (D4), the build's `THIRD_PARTY_NOTICES` (plugin of `vite.config.ts`, which already carries the four text fonts) gets one block per font with its licence text unmodified (the `LICENSE` of `@fontsource/roboto`, `assets/fonts/selawik/LICENSE.txt`), as the OFL asks of a redistributed font; scenario "The licence notices carry both fonts", tasks 3.3 and 3.4.
- `assets/README.md` lists Selawik (and the brand files' folder already listed stays); `credits.test.ts` checks the licence of `node_modules/@fontsource/roboto/package.json` and the "SIL Open Font License, Version 1.1" line of `assets/fonts/selawik/LICENSE.txt`.

### D4. Two credits, Roboto and Selawik, after the fonts

Two entries after `fonts` in `CREDITS`: `roboto` ("Roboto", "@fontsource", "SIL OFL 1.1", `https://fontsource.org/fonts/roboto`) and `selawik` ("Selawik", "Microsoft", "SIL OFL 1.1", `https://github.com/microsoft/Selawik`). Ten credits. Alternative rejected: appending "Roboto" to the existing fonts credit: Selawik has another source, so it needs its own credit anyway, and two separate credits keep the existing scenario "The fonts credit names the four fonts" true and unchanged. The scenarios that count credits (`help-dialog`, `i18n`) say ten instead of eight.

### D5. The screenshot command (decision 0141)

- `npm run screenshots [-- <screen>...]` runs `node scripts/screenshots.ts`. The script holds pure functions, tested by Vitest like `scripts/test-smoke.ts`: `changeName(env, branch)` (`TTUFX_SCREENS_CHANGE`, else the branch without `change/`, else `local`), `selectScreens(declared, names)` (unknown name → error naming it and the declared ones), `screensRun(selection, change, env, platform)` (the `npx playwright test --config playwright.screens.config.ts --grep …` command, `TTUFX_SCREENS_CHANGE` and `TTUFX_SCREENS_DIR` passed in the environment), `expectedShots(selection)` (`<name>.png`, plus `<name>--themed.png` for an online screen) and `checkShots(dir, expected)` (each file present, a PNG whose IHDR says 1280×800; returns the faults). The CLI entry: select, empty the change folder, run Playwright, check, print the folder and exit non-zero on any fault.
- The declared list is data: `e2e/screens/screens.ts` exports `SCREENS: readonly { name, online, title }[]` (the six of the spec, all online). The script imports it (Node strips the types), so the list cannot differ from what is captured.
- Captures: `e2e/screens/online.screen.ts`, one Playwright test per screen and look, titled `<name> [default]` / `<name> [themed]` (the grep of a run is `^(sign-in|privacy) \[`). `beforeAll` starts the fake provider and two signed-in servers (`startSignedIn`), the second with `theme_dir` = absolute path of `deploy/theme`; owners Ada (whitelisted) and a second owner for the owner screen. Each test reaches its screen with the existing helpers (`signIn`, `signedInOn`, `openShare`, `onDocuments`, the account trigger, the Privacy link), waits for `document.fonts.ready`, and calls `capture(page, name, look)` (`e2e/screens/capture.ts`), which writes `<TTUFX_SCREENS_DIR>/<name>[--themed].png` with `page.screenshot({ animations: 'disabled' })`.
- `playwright.screens.config.ts` spreads `playwright.config.ts` (same three `webServer` entries and ports, so the page is built and the server binaries compiled the same way) and overrides `testDir: 'e2e/screens'`, `testMatch: '**/*.screen.ts'`, one `chromium` project with `viewport: { width: 1280, height: 800 }`, `deviceScaleFactor: 1`, `retries: 0`, reporter `list`. The default config's `testMatch: '**/*.spec.ts'` never matches `*.screen.ts`, so `npm run test:e2e` and CI do not run them; no workflow calls the script.
- `screenshots/` is added to `.gitignore`.
- Proof (brief: "a unit or e2e test proves the script writes one PNG per declared screen"): Vitest covers the selection, the command, the expected names and `checkShots` on a temporary folder of generated PNG headers (one missing, one 800×600, one right); the command itself refuses to end green unless one 1280×800 PNG per declared screen and look exists, and the apply runs it once for real (task 8.x). Alternative rejected: an e2e test in the default suite that runs the tool: Playwright inside Playwright, ports shared with the running `webServer`, and it would put the captures into CI against the brief.
- Docs: `AGENTS.md` (Commands) gets one bullet; decision 0141 records the tool and the rule "a change that touches the interface attaches or links the pictures of its screens in its pull request and someone looks at them before merge".

### D6. Tests and ports

Ports for Playwright in this worktree: `TTUFX_PORT=5196 TTUFX_SERVER_PORT=7196 TTUFX_SERVED_PORT=7197`. The mark and font scenarios go into `e2e/owner-auth.spec.ts` under a new `describe` per requirement (its `visitor` helper and servers already exist); the credits into `e2e/help-dialog.spec.ts`. Test names are `<Requirement> › <Scenario>`.

### D7. HostAdapter

Nothing goes through the `HostAdapter`: the sign-in screens exist only in the online mode, the fonts and marks are static files of the page build, and the screenshot command is a development tool outside the application.

### D8. Choices made at apply (part B)

- The grep of a run is ` (sign-in|privacy) \[`, not `^(sign-in|privacy) \[` as D5 first said: Playwright matches `--grep` against the whole title path (project, file, title), so `^` never matched and the first run found no test. The title follows a space in that path. On Windows the pattern is wrapped in double quotes, since the command goes through `cmd.exe`, which otherwise reads `^` and `|`.
- An unknown screen name exits with the status 2 (an error of usage, before any capture); a failed capture keeps Playwright's status, and a missing or wrong picture after a green run exits 1.
- The change folder is emptied before each run, so a picture of a previous run never passes the check.
- `playwright.screens.config.ts` also sets `locale: 'en-US'` on its project, so that the pictures do not depend on the language of the machine; `capture` waits for the `load` event and `document.fonts.ready`.
- Ports of this run: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183` (the coordinator's, which replace those of D6 for part B).

### D9. Visual verdict (apply, 2026-12-11)

The twelve pictures of `screenshots/provider-assets-and-screenshots/` were opened and looked at, `sign-in` also zoomed four times on its buttons. Sign-in: the Google button shows the gradient "G" alone, no white square and no grey frame around it, centred on the label's line; its label is visibly Roboto Medium (the flat-topped "G" and round "o" of Roboto, not the system font of the heading); the Microsoft button shows the four squares and a Selawik Semibold label (Segoe-like humanist letters, grey `#5E5E5E`), aligned with its mark. The themed look adds the example logo above the heading, the buttons unchanged. Owner screen, documents page, Share dialog, account menu and privacy page are shown whole in both looks, the theme's colours (button, links, logo) on the themed ones. No defect seen.

Gate of part B: the full Chromium e2e suite gave 4756 passed, 3 failed; two were 30 s timeouts of a `beforeEach` under load (`agent-commands.spec.ts` "A command builds a Base with two Crews on the board", `document-file.spec.ts:3120`), green on a rerun; the third, `text-style.spec.ts:734` "A font that fails to load leaves the board usable", fails the same with the page files of part A reverted: Caveat is installed in the fonts of this Mac (`Caveat-400.ttf`, `Caveat-600.ttf`), so `document.fonts.check('16px "Caveat"')` is true; a machine dependency of that test, not of this change.

## Risks / Trade-offs

- [The Google file uses a Figma `foreignObject` for its gradient] → Chromium, Firefox and WebKit draw `foreignObject` inside an SVG image; if one does not, the mask still clips to the "G" shape and the blurred ellipses show the main colours. The screenshot of `sign-in` is where someone looks.
- [Showing only the central window of the Google file] → the file is unmodified, but what is shown is a crop of it. Google's guidelines ask for the "G" on a white button with the `#747775` border, which the button itself draws. Doubt left to the owner.
- [Selawik is metric-compatible, not identical, to Segoe UI] → the brief's choice; Microsoft names it as the fallback of Segoe UI.
- [`checkShots` proves the files, not their content] → the pictures are for a human; their content is the reviewer's job.
- [A dev server of another checkout on the default ports] → `TTUFX_PORT`, `TTUFX_SERVER_PORT`, `TTUFX_SERVED_PORT` move the screens config too.

## Migration Plan

None: static files and a development tool. Rollback is a revert.

## Open Questions

None blocking. For the owner: whether the review rule of decision 0141 (pictures attached to the pull request) should become a check of the batch coordinator.
