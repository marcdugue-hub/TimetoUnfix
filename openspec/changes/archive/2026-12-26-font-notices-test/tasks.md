# Tasks

## 1. The font notices are in the package

- [x] 1.1 Write the test `The package carries the license notices › The font notices are in the package` back in `e2e-packaged/notices.spec.ts` (design D1 to D3): `BUNDLED_FONTS` declared once (Inter, Lora, Caveat, JetBrains Mono, Roboto, Selawik); the sorted unique families of `document.fonts` equal it; `/THIRD_PARTY_NOTICES` names each family; `/SIL OPEN FONT LICENSE Version 1\.1/g` matches `BUNDLED_FONTS.length` times. Build a package (`npm run build && npm run build:electron && npm run build:cli && npm run package -- --dir -c.directories.output=<folder outside iCloud>`), then run `TTUFX_APP=<folder>/mac-arm64/TimeToUnfix.app/Contents/MacOS/TimeToUnfix npx playwright test -c playwright.packaged.config.ts e2e-packaged/notices.spec.ts -g "The font notices are in the package"`. Expected: it passes, because the behaviour already holds (design D4). Prove it is not vacuous: run it once with `BUNDLED_FONTS` cut to the four text fonts (uncommitted) and see it fail on the declared-families assertion (Roboto and Selawik unexpected), then restore the six. Commit the test alone, subject `test(package): The package carries the license notices › The font notices are in the package`, with `Red: n/a (regression test of behavior that already holds: the package already ships six fonts and six notices, issue #369)` and the result of the four-family run in the body.
- [x] 1.2 Implement it: nothing to implement, the package already carries the six notices (design, Context). Verify: the command of 1.1 passes on the unchanged package, and the whole file `e2e-packaged/notices.spec.ts` passes (four tests).

## 2. Documentation

- [x] 2.1 In `assets/README.md`, make the overview row of `fonts/` say what the folder holds: the licences of the four bundled text fonts and the Selawik font of the Microsoft sign-in button (Roboto's licence comes from `@fontsource/roboto`), all SIL OFL 1.1, the six notices shipped in `THIRD_PARTY_NOTICES`. Verify: the row names six fonts and `npm run test:unit` passes (old-name guard). Commit as `docs(assets): ...`.

## 3. Gate

- [ ] 3.1 Run the batch gate with the packaging step (`gate.sh --pkg`, packaged smoke on macOS): every packaged test passes. Verify: the gate output shows no failure.
- [ ] 3.2 `Package (Linux)` is green on the pull request (the packaging smoke runs the restored test on the AppImage). Verify: the check is green on the pull request (coordinator).

## Workflow follow-up

- Archive the change once merged (`openspec archive font-notices-test`), which writes the six-font requirement into `openspec/specs/desktop-packaging/spec.md`.
