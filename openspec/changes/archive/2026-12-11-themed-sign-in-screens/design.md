## Context

See proposal.md (Why). The five screens shown in place of a board share the `.account-screen*` rules of `src/app/theme/screens.css`, which read only `--ttufx-` tokens (decision 0132, checked by `src/app/theme/screens.test.ts`), and a server theme overrides those tokens and describes a logo (decision 0135, `src/app/collab/theme.ts`, component `src/app/theme/ServerLogo.tsx`). `BoardPage.tsx` mounts the screens (around line 1538) and passes `logo` to `SignInScreen` only; `DocumentsPage.tsx` mounts its own `SignInScreen` with the logo. The provider links read `--ttufx-button-*` tokens and hold text only. The page's CSP (`crates/board-server/src/lib.rs`) allows `img-src 'self' data: blob:` and `font-src 'self' data:`. No part of this change depends on the shell: the desktop app never shows these screens and nothing goes through the HostAdapter. No unFIX semantics are involved (the `unfix-model` skill does not apply).

## Goals / Non-Goals

**Goals:**
- The screens before a board read the theme: tokens (already), and the logo on all five.
- Provider buttons acceptable under Google's and Microsoft's sign-in button guidelines.
- Zero change of behaviour, text, route, focus order or accessible name; existing e2e tests unchanged and green.

**Non-Goals:**
- A new layout (the brief keeps a centred card), a dark variant of the provider buttons, a theme switch for the provider buttons, new tokens, bundling Roboto or Segoe UI, a change of the i18n keys.

## Decisions

### D1. The logo on every screen before a board

`OwnerScreen`, `TrashScreen`, `LinkScreen` and `NameScreen` take the same optional `logo?: Promise<ServerLogo | null>` prop as `SignInScreen` and render `<ServerLogo logo={logo} />` as the first child of `.account-screen-card`, before the `h1` (for `NameScreen`, inside the `form` card, before its `h1`). `BoardPage.tsx` passes the `logo` promise it already holds. The existing rule `.account-screen-card > .server-logo` and `.server-logo-link` apply unchanged. When a logo link is present it comes first in the tab order of the card, as on the sign-in screen today (an addition only under a theme with a link; the order of the existing controls is unchanged). Alternative: a shared `AccountScreen` wrapper (rejected for now: five small components, a refactor task may do it if the duplication bothers).

### D2. Provider buttons: fixed brand styles in `providers.css`

The guidelines ask for fixed colours that a theme must not alter, so they cannot be tokens (a theme could override them) and cannot sit in `screens.css` (whose check forbids raw colours). They go in a new `src/app/theme/providers.css`, imported in `src/app/main.tsx` right after `screens.css`, with the classes `sign-in-provider sign-in-provider-google|microsoft` added to the sign-in links next to `account-screen-provider` (kept: existing selectors and tests still find it). Higher specificity (`.account-screen-provider.sign-in-provider-google`) overrides the token colours. Values:

- Google (light theme of Google's guidelines): background `#FFFFFF`, border `1px solid #747775`, text `#1F1F1F`, `font: 500 14px/20px Roboto, Arial, sans-serif`, the "G" 20px, 12px gap, height 40px, padding 0 12px, radius 4px; hover a `#1F1F1F` state layer at 8% (`background: #F2F2F2` equivalent, kept as an `rgba` over white), mark and label centred.
- Microsoft (Microsoft identity platform branding guidelines, light): background `#FFFFFF`, border `1px solid #8C8C8C`, text `#5E5E5E`, `font: 600 15px "Segoe UI", system-ui, sans-serif`, the four-square mark 21px, 12px gap, height 41px, padding 0 12px, radius 0; hover `#F3F3F3`.
- Focus: `:focus-visible` gets `outline: var(--ttufx-focus-ring-width) solid var(--ttufx-focus-ring-color)` with an offset of 2px (the only tokens in the file: keyboard behaviour follows the theme's focus ring like every other control). Reduced motion: the transition rule of `screens.css` already covers `.account-screen-provider`.

`screens.test.ts` keeps checking `screens.css` only; a comment at the top of `providers.css` states why it holds raw values (decision 0137). The NameScreen submit button, which also wears `account-screen-provider`, is not a provider button and keeps the tokens.

Fonts: Roboto and Segoe UI are named but not bundled (Segoe UI cannot be redistributed; bundling Roboto adds a dependency and a notice for one button). Where the font is missing the stack falls back. Recorded as a doubt for the owner.

### D3. Marks as inline SVG, decorative

A new `src/app/account/ProviderMark.tsx` draws the Google "G" (four paths, the colours of Google's asset) and the Microsoft mark (four squares `#F25022`, `#7FBA00`, `#00A4EF`, `#FFB900`) as inline `<svg aria-hidden="true" focusable="false" data-testid="provider-mark-<id>">`, placed before the label inside the link. Inline avoids an asset request and any CSP question; `aria-hidden` keeps the accessible name equal to the label, so `signInWith(page, 'Google')` and every existing test still resolve. The source files go in `assets/brands/google-g.svg` and `assets/brands/microsoft.svg`, downloaded from the providers' own branding pages (Google Identity "Sign in with Google branding guidelines" asset pack; Microsoft identity platform "Sign-in branding guidelines" assets), with `assets/brands/README.md` recording the source address, the date and the terms: trademarks, used unmodified only to label the sign-in with that provider, as the guidelines allow; not an open licence, never used elsewhere. `assets/README.md` gets a row. These are not Microsoft Office icons (AGENTS.md rule).

### D4. Labels unchanged

The label stays `auth.signInWith` ("Sign in with {provider}" / "Se connecter avec {provider}"), a wording both guidelines accept, so no dictionary change.

### D5. Tests

Playwright only (the behaviour is visual and needs a server): `e2e/server-theme.spec.ts` gets the two new logo scenarios (helpers `themed`, `ownerOn`, `makeLink`, `linkAddress`, `openLink`, `joinAs` from `e2e/helpers/links.ts`, the trash through the documents page as in `e2e/documents-page.spec.ts`); `e2e/owner-auth.spec.ts` gets the four provider button scenarios (computed styles through `getComputedStyle`, the mark by `data-testid` and `aria-hidden`, box positions for "to the left"). Colours compare as `rgb()` strings. The theme scenario reuses `themed` of `server-theme.spec.ts` (moved to a helper if needed). Every Red fails on an assertion: the screens and links already exist, so the logo count is 0, the colours are the token ones and the mark is missing; no stub is needed. The focus ring scenario may already pass if a global rule draws the outline; then it is committed as a guard with the scratch edit that showed it fail (`outline: none` on the link).

## Risks / Trade-offs

- [Fonts not bundled] → the button may render in Arial or system-ui where Roboto or Segoe UI is missing; colours, mark and layout still follow the guidelines. Owner may ask for bundled Roboto later.
- [Trademark marks in a public repository] → kept unmodified, used only on their sign-in buttons, terms recorded; removing a provider removes its mark.
- [A theme with a dark surface] → white provider buttons on a dark card stay readable and are what the guidelines ask (dark variants exist but are out of scope).

## Migration Plan

None: a page change shipped with the next release; servers without a theme look as before except the provider buttons.

## Choices made during the apply step

- 1.5: no shared card header for the five screens (each gained one line); the listed e2e set ran green, 94 tests.
- The unknown guest link of the name/link scenario first shows the name screen: the server refuses the token only when the visitor joins, so the test joins as `Bob` before looking for the link screen (fixed in its own test commit).
- The owner/trash scenario reuses one themed server with two owners (`themed` takes an optional owner list); the trashed board is created and deleted through the server routes of the documents page (`callServer`), then opened by its address.
- The theme scenario lives in `e2e/server-theme.spec.ts` (it needs `themed`), under the describe of the `owner-auth` requirement; it is a guard (the brand values read no token), shown failing with a scratch `var(--ttufx-button-background)`.
- The focus scenario presses Tab until the Google link has the focus (the board's toolbar behind the screen holds tabbable controls before it), as the scenario's "presses Tab until" says.
- The marks were written from the standard paths and colours, not downloaded during the step (no network use by the agent); `assets/brands/README.md` names the official pages. Doubt for the owner: check them against the providers' asset packs.
- Gate (3.1): lint, lint:rust, typecheck, test:core, test:unit green; full e2e 4739 passed, 1 failed: `e2e/text-style.spec.ts` "A font that fails to load leaves the board usable", which fails the same way on the sources of the proposal commit, because Caveat is installed in `~/Library/Fonts` of the machine (`document.fonts.check` finds the local face); not caused by this change, left unchanged. The 14 fluidity tests skipped by that failure ran with `--no-deps`: 13 passed.
- 3.3 (screenshots for the pull request) is left to the coordinator.
- Google hover: `#F2F2F2` (the 8% `#1F1F1F` state layer over white, flattened).

## Open Questions

None blocking. Doubts for the owner: bundling Roboto (D2), dark variants of the buttons under a dark theme.
