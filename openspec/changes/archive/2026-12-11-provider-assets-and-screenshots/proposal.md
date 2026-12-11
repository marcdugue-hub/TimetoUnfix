## Why

Issue #336 (epic #316, follow-up of #308 and PR #327): the provider marks of the sign-in buttons were drawn from memory (decision 0137 left "a check against the providers' asset packs" open), the Google mark is the old four-colour "G" instead of the current gradient "G", and the button fonts are only named (Roboto, Segoe UI), so most visitors see Arial or the system font. The owner also asks that a change touching the interface comes with screenshots that someone looks at before merge, and there is no tool to make them.

## What Changes

- **Official marks.** `assets/brands/google-g.svg` becomes, byte for byte, the icon of the light square "Show text=No" button of Google's sign-in asset pack (the 2025 gradient "G"); `assets/brands/microsoft.svg` becomes, byte for byte, Microsoft's `ms-symbollockup_mssymbol_19.svg`. The page draws these files (as images) instead of inline paths written by hand. `assets/brands/README.md` gives each file's source URL, date read, SHA-256 and terms of use.
- **Bundled fonts.** Roboto Medium (500, Latin, `@fontsource/roboto`, OFL-1.1) for the Google button and Selawik Semibold (600, Microsoft's open, metric-compatible stand-in of Segoe UI, OFL-1.1, woff2 self-hosted in `assets/fonts/selawik/` with its licence) for the Microsoft button, both served from the page's own origin. No font from Google's servers; the content security policy keeps `font-src 'self' data:`.
- **Credits.** The Licenses and credits tab gains two credits, Roboto and Selawik (ten credits).
- **Screenshot tool.** `npm run screenshots [-- <screen>...]` (`scripts/screenshots.ts`, its own Playwright config) captures named screens at 1280×800 into the git-ignored `screenshots/<change>/`, in the default look and, for an online screen, with the example theme of `deploy/theme/`. Screens are declared in `e2e/screens/`, reusing the e2e helpers. It ships with six screens: the sign-in screen, the owner screen (board of another owner), the documents page, the Share dialog, the account menu, the privacy page. Not run by CI; the command checks it wrote one PNG of 1280×800 per declared screen and look.
- **Docs.** Decision 0140 (official marks and bundled fonts), decision 0141 (the screenshot tool); `AGENTS.md` (Commands) documents the tool.

## Capabilities

### New Capabilities

- `review-screenshots`: the command that captures the declared screens of a change for review before merge.

### Modified Capabilities

- `owner-auth`: "The provider buttons follow the provider's guidelines" names the current Google "G" and Selawik instead of Segoe UI; new requirements "The provider marks are the providers' official files" and "The provider buttons render in a bundled font".
- `help-dialog`: "The Licenses tab credits every part of the application" gains the Roboto and Selawik credits (ten credits); "The credits open their links outside the application" counts ten links.
- `i18n`: "The Help dialog is translated" counts ten credits in its scenario on the credits.

## Impact

- `assets/brands/` (two files replaced, README), new `assets/fonts/selawik/` (one woff2, `LICENSE.txt`, README), `assets/README.md`; `package.json` (`@fontsource/roboto` pinned, script `screenshots`); `src/app/account/ProviderMark.tsx`, `src/app/theme/providers.css`, `src/app/help/credits.ts` and their tests; `e2e/owner-auth.spec.ts`, `e2e/help-dialog.spec.ts`.
- New: `scripts/screenshots.ts` (+ Vitest test), `playwright.screens.config.ts`, `e2e/screens/`, `.gitignore` entry `screenshots/`.
- The font and mark files are part of the page build, so the desktop package carries them too (about 30 KiB), but the desktop app never shows a sign-in screen and never requests them.
- No change to the server, the core, the document, the history, the `HostAdapter`, the i18n dictionaries or the token contract of decision 0132. No user gesture is added: no undo/redo impact.
- Out of scope: dark variant of the buttons (#332), the "More" menu (#333), the header (#334), privacy cards (#335).
