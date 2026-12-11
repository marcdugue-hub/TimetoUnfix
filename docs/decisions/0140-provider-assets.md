# 0140 - The provider marks are the official files; the button fonts are bundled

**Status**: Proposed (owner's decisions of issue #336, 2026-12-11; change `provider-assets-and-screenshots`, part A).

## Context

Decision 0137 put the providers' marks on the sign-in buttons, but drew them from memory (the old four-colour Google "G" and hand-written Microsoft squares), and named Roboto and Segoe UI without bundling them: on a machine without these fonts the buttons fell back to Arial or the system font. The owner asked for the providers' official files and for both fonts to be bundled, never loaded from Google's servers.

## Decision

- **Official files, byte for byte.** `assets/brands/google-g.svg` is the light square "Show text=No" icon button of Google's sign-in asset pack (`signin-assets.zip`, `Android + Web/SVG/Light/Theme=Light, Show text=No, Shape=Square, Platform=Android+Web.svg`, with the current gradient "G"); `assets/brands/microsoft.svg` is `ms-symbollockup_mssymbol_19.svg` of Microsoft's sign-in branding guidelines. Both copied with `cp`, never edited; `assets/brands/README.md` records the source URL, the date read (2026-12-11), the SHA-256 and the terms of use, and `src/app/account/brands.test.ts` checks the SHA-256 and the official colours.
- **Drawn as images.** `ProviderMark.tsx` renders each file as `<img alt="">` inside an `aria-hidden` span, imported with `?no-inline` so that Vite serves the file's exact bytes instead of a rewritten `data:` URI. No inline copy of either mark remains.
- **The Google window.** The Google file is the whole 40×40 icon button; the page shows its central 20×20 window (overflow hidden, `img` offset by −10px), which holds the "G" alone, the size the guidelines give on a 40px button. The window has `mix-blend-mode: multiply` so its white takes the grey of the hovered button. The Microsoft file shows at its own 21×21.
- **Roboto from `@fontsource`.** `@fontsource/roboto` 5.3.1 (OFL-1.1, pinned like the other `@fontsource/*`), one `@font-face` Roboto 500 latin woff2 in `src/app/theme/providers.css`, no `local()`, `font-display: swap`.
- **Selawik for Segoe UI.** Segoe UI cannot be redistributed: the Microsoft button uses Selawik Semibold, Microsoft's open, metric-compatible stand-in, self-hosted in `assets/fonts/selawik/` (`selawksb.woff2` of release 1.01 and the repository's `LICENSE.txt`, unmodified, with a README of source, date and SHA-256); stack `600 15px Selawik, "Segoe UI", system-ui, sans-serif`.
- **No font from another origin.** Both faces are files of the page build, fetched only when a sign-in button is drawn; the page policy keeps `font-src 'self' data:` (proved by "The sign-in screen loads no font from another origin").
- **Credits and notices.** Two credits after the fonts in the Licenses tab, Roboto (`@fontsource`) and Selawik (Microsoft), both SIL OFL 1.1 (ten credits); `THIRD_PARTY_NOTICES` carries both licences; `assets/README.md` lists both.

This amends decision 0137 on two points: "Marks" (inline drawings replaced by the official files drawn as images) and "Fonts named, not bundled" (both fonts are now bundled).

## Consequences

- The desktop build carries the two font files and the two marks (one page build) but never requests them: the sign-in screens are online only.
- What shows of the Google file is a crop of an unmodified file; the button itself draws the white background and the `#747775` border the guidelines ask. Left to the owner if Google's review of the button ever objects.
- Dark variants of the buttons stay out of scope (#332).
