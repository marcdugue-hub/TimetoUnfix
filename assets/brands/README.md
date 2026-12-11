# Provider marks

The marks of the sign-in providers, drawn on their sign-in buttons only (change
`themed-sign-in-screens`, decision 0137). The page draws them as inline SVG
(`src/app/account/ProviderMark.tsx`) with the same paths and colours as these files.

| File | Mark | Source | Read on |
|---|---|---|---|
| `google-g.svg` | The standard multicolour "G" of Google | "Sign in with Google branding guidelines", Google Identity, https://developers.google.com/identity/branding-guidelines (the "G" of the downloadable button assets) | 2026-12-11 |
| `microsoft.svg` | The four-square Microsoft logo (`#F25022`, `#7FBA00`, `#00A4EF`, `#FFB900`) | "Sign-in branding guidelines for applications", Microsoft identity platform, https://learn.microsoft.com/entra/identity-platform/howto-add-branding-in-apps | 2026-12-11 |

## Terms of use

These are **trademarks of their owners, not open-licensed artwork**. Each provider's guidelines
allow its mark on a button that signs in with that provider, unmodified (no recolouring, no
cropping, no other shape), at the sizes and with the colours the guidelines give. The project uses
them only for that: one mark on the button of its own provider, on the sign-in screen of an online
board. They are never used elsewhere in the application, in an export, in the documentation or as
an icon, and a provider removed from the page takes its mark with it.

The Microsoft logo here is the corporate mark of the identity platform's sign-in button, not a
Microsoft Office icon (rule of `AGENTS.md`).
