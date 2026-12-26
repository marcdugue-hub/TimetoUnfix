# Proposal

## Why

The packaged test `The package carries the license notices › The font notices are in the package` was removed on the owner's decision (issue #369, 2026-12-19): it expected the SIL Open Font License notices of four fonts in `THIRD_PARTY_NOTICES`, while the package has shipped six fonts since the sign-in buttons got Roboto and Selawik (decision 0140, #338). It kept `Package (Linux)` red on every packaging pull request, hiding real failures. The check is worth having back, counted against what the package really ships.

## What Changes

- Recount the bundled fonts from the package itself: the page declares and ships six font families, Inter, Lora, Caveat and JetBrains Mono (the text fonts of `text-style`) and Roboto and Selawik (the fonts of the sign-in buttons, decision 0140), and `THIRD_PARTY_NOTICES` carries one SIL Open Font License notice for each of the six. No font is missing a notice and no notice names a font that is no longer shipped, so no notice has to be added or removed.
- Bring back the packaged test `The font notices are in the package` in `e2e-packaged/notices.spec.ts`, with its name and its intention (one SIL OFL notice per bundled font), the six families declared once in the test, and a check that the families the packaged page declares are exactly that list, so that the next bundled font without a notice fails the test instead of drifting silently.
- Update the requirement "The package carries the license notices" of `desktop-packaging` from four fonts to six, and its scenario "The font notices are in the package".
- Bring the overview row of `assets/README.md` for `fonts/` in line (it still speaks of four fonts while the folder also holds Selawik).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `desktop-packaging`: the requirement "The package carries the license notices" names the six bundled fonts, and its scenario "The font notices are in the package" checks the six notices against the families the package declares.

## Impact

- Test: `e2e-packaged/notices.spec.ts` (one test restored). Runs in the packaged smoke (`npm run test:packaged`, workflow `Package (Linux)`).
- Docs: `assets/README.md` (one row).
- No change to the page, the shell, the core, the build (`vite.config.ts` already writes the six notices) or the content of the package.
