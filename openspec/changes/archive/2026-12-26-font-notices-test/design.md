# Design

## Context

See proposal.md (Why). Observed on `main` (0c1635fb), read from the repository and a production build (`dist/`):

- The page declares six `@font-face` families: Inter, Lora, Caveat and JetBrains Mono in `src/app/text/fonts.css`, Roboto (500) and Selawik (600) in `src/app/theme/providers.css`; both stylesheets are imported by `src/app/main.tsx`, so the packaged page carries all six (16 woff2 files in `dist/assets/`).
- The `third-party-notices` plugin of `vite.config.ts` writes one titled block per font into `THIRD_PARTY_NOTICES`: the four `assets/fonts/LICENSE-*.txt`, `node_modules/@fontsource/roboto/LICENSE` and `assets/fonts/selawik/LICENSE.txt`. Each licence file holds the heading `SIL OPEN FONT LICENSE Version 1.1` once; the built `THIRD_PARTY_NOTICES` holds it six times, with the block titles `Inter (text font)`, `Lora (text font)`, `Caveat (text font)`, `JetBrains Mono (text font)`, `Roboto (font of the Google sign-in button)` and `Selawik (font of the Microsoft sign-in button)`.
- So notices and shipped fonts already agree (six and six): the removed test was wrong, not the package. No notice is missing and none is stale, so the brief's "fix it test-first" case does not arise.
- The main spec `desktop-packaging` still says "four bundled fonts" in "The package carries the license notices"; `assets/README.md` says "four" in its overview row for `fonts/`.

## Goals / Non-Goals

**Goals:**
- The restored test keeps its name `The font notices are in the package` (describe `The package carries the license notices`) and its intention: one SIL OFL notice per bundled font.
- The list of bundled families is written once, in the test, and the test fails when the package's fonts and the notices drift apart in either direction.

**Non-Goals:**
- No change to the build, the notices, the fonts or the page. No change to the requirement "The package carries the four fonts" (it is about drawing the text fonts, which stay four).
- No new decision record: this restores a test the owner removed on purpose and follows the brief of #369; decision 0140 already records the two sign-in fonts and their notices.

## Decisions

- **D1. The families are declared once, in the test** (`const BUNDLED_FONTS = ['Inter', 'Lora', 'Caveat', 'JetBrains Mono', 'Roboto', 'Selawik']`), and the expected number of OFL notices is `BUNDLED_FONTS.length`, as the brief asks (a list rather than a bare count). Alternative: read the list from `vite.config.ts` or the build: rejected, a test that reads its expectation from the code under test checks nothing.
- **D2. The test checks the list against what the package really ships**: it reads the families the packaged page declares (`document.fonts`, the `FontFaceSet` of the page, which lists every `@font-face` of the loaded stylesheets whether or not the face is loaded yet), deduplicated and sorted, and expects exactly `BUNDLED_FONTS`. Together with "each family is named in the text" and "exactly `BUNDLED_FONTS.length` OFL headings", a newly bundled font without a notice fails (the declared families no longer match), and so does a notice left for a font no longer shipped (one OFL heading too many). This is what made the old test rot unnoticed: it checked a list nobody compared with the package. Alternative: list the woff2 files of the package: rejected, file names carry hashes and weights, and the declared family is what the licence is about. Alternative: keep only the count: rejected by the brief.
- **D3. Counting**: the OFL heading is matched as in the removed test, `/SIL OPEN FONT LICENSE Version 1\.1/g` (each of the six licence texts holds it exactly once; the licence text also contains "SIL Open Font License, Version 1.1" in mixed case in its body, which this case-sensitive pattern does not count).
- **D4. TDD**: the behaviour already holds (the package carries the six notices), so the restored test is a regression test and passes on its first run. Its test commit carries `Red: n/a (regression test of behavior that already holds: the package already ships six fonts and six notices, issue #369)`, which the protocol allows for exactly this case. To prove it is not vacuous, the apply step runs it once, uncommitted, with `BUNDLED_FONTS` cut to the old four families and records in the commit body that it fails on the declared-families assertion; the committed test is the six-family one. There is no implementation commit: the only other change is documentation (`assets/README.md`).
- **D5. HostAdapter**: nothing in this change depends on the shell; the test reads `THIRD_PARTY_NOTICES` through the page's `fetch` on the application protocol, as the other notice tests do, and no `HostAdapter` function is involved.

## Risks / Trade-offs

- [Chromium's `FontFaceSet` iteration differs in the packaged Electron] → it is the same Chromium as the e2e suite; the test is run locally on the macOS package (`gate.sh --pkg`) and in `Package (Linux)` before merge.
- [A future font is bundled on purpose] → the test fails until the font gets its notice and joins `BUNDLED_FONTS`: that is the intended reminder, and the failure message names the family.
- [The test passes on its first run] → accepted and justified (D4), with the four-family mutation run recorded.
