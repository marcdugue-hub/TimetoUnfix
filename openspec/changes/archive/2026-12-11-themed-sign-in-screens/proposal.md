## Why

The owner finds the sign-in screens "not at all in the style of the site" (issue #308, epic #316). Change `design-tokens` (decision 0132) moved the rules of these screens onto the public `--ttufx-` tokens and change `server-theme` (decision 0135) lets a server supply their values and a logo, but the logo shows on the sign-in screen only, and the provider buttons are plain token buttons with text alone, which neither Google's nor Microsoft's sign-in button guidelines accept. This change finishes the screens before a board: the theme's logo on every one of them, and provider buttons as each provider asks.

## What Changes

- **Logo**: the logo of the server's theme (change `server-theme`) also shows above the title of the owner screen (board of another owner), the trash screen, the guest link screen (link gone) and the name screen, with the same component and the same rules (alt text, optional link in a new tab, nothing when absent or broken).
- **Provider buttons**: each sign-in link becomes a white button holding the provider's mark then its existing label ("Sign in with Google", "Sign in with Microsoft", translated as today), in the colours, border and font of the provider's guidelines (Google: white, 1px `#747775`, text `#1F1F1F`, Roboto Medium 14px, the standard "G"; Microsoft: white, 1px `#8C8C8C`, text `#5E5E5E`, Segoe UI Semibold 15px, the four squares). These fixed brand values live in a stylesheet of their own, `src/app/theme/providers.css`, that a theme does not restyle; the card, title, message, field and layout keep reading the tokens. A focused provider button shows the token focus ring.
- **Marks**: the two marks as inline SVG, decorative (`aria-hidden`), their source files and terms of use recorded in `assets/brands/` and `assets/README.md`.
- **Unchanged**: layout (a centred card), texts and keys, routes, the order of the controls, accessible names, keyboard and screen reader behaviour; the e2e tests of these screens keep passing; the token contract of decision 0132.
- **Docs**: decision 0137.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `server-theme`: the requirement "The online screens show the logo of the theme" extends to the owner, trash, guest link and name screens.
- `owner-auth`: a new requirement, "The provider buttons follow the provider's guidelines".

## Impact

- Page: `src/app/account/SignInScreen.tsx`, `OwnerScreen.tsx`, `TrashScreen.tsx`, `src/app/share/LinkScreen.tsx`, `NameScreen.tsx` (a `logo` prop), `src/app/BoardPage.tsx` (passes `logo` to them), a new `src/app/account/ProviderMark.tsx`, a new `src/app/theme/providers.css` imported after `screens.css`; tests Playwright `e2e/server-theme.spec.ts`, `e2e/owner-auth.spec.ts`.
- Assets: `assets/brands/` (two SVG files and a README), `assets/README.md`.
- No change to the server, the core, the document, the history, the HostAdapter, the desktop app (it never shows these screens), the page's CSP or the i18n dictionaries. No user gesture is added: no undo/redo impact.
