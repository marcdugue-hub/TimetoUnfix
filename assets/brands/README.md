# Provider marks

The marks of the sign-in providers, drawn on their sign-in buttons only (change
`themed-sign-in-screens`, decision 0137). Since change `provider-assets-and-screenshots`
(decision 0140) both files are the providers' official files, **byte for byte as downloaded**
(copied with `cp`, never opened in an editor or a formatter), and the page draws these files as
images (`apps/editor/src/app/account/ProviderMark.tsx`). `apps/editor/src/app/account/brands.test.ts` checks the SHA-256
below.

| File | Mark | Source | Read on | SHA-256 |
|---|---|---|---|---|
| `google-g.svg` | Google's current gradient "G", on the 40×40 light square icon button of the pack | "Sign in with Google branding guidelines", Google Identity, https://developers.google.com/identity/branding-guidelines; asset pack https://developers.google.com/static/identity/images/signin-assets.zip, file `Android + Web/SVG/Light/Theme=Light, Show text=No, Shape=Square, Platform=Android+Web.svg` | 2026-12-11 | `6587b180203a99da15c0a041018e15c94ffd9556c4b9855bdc69806081a93791` |
| `microsoft.svg` | The four-square Microsoft logo (`#f25022`, `#7fba00`, `#00a4ef`, `#ffb900`) | "Sign-in branding guidelines for applications", Microsoft identity platform, https://learn.microsoft.com/entra/identity-platform/howto-add-branding-in-apps; file https://learn.microsoft.com/en-us/entra/identity-platform/media/howto-add-branding-in-apps/ms-symbollockup_mssymbol_19.svg | 2026-12-11 | `929f48f88c8ca7f3f5d294be47ec4caf51acc28ac25340c19a903125d7ecd84a` |

## Terms of use

These are **trademarks of their owners, not open-licensed artwork**. Each provider's guidelines
allow its mark on a button that signs in with that provider, unmodified (no recolouring, no
cropping, no other shape), at the sizes and with the colours the guidelines give. The project uses
them only for that: one mark on the button of its own provider, on the sign-in screen of an online
board. They are never used elsewhere in the application, in an export, in the documentation or as
an icon, and a provider removed from the page takes its mark with it.

The Google file is the whole icon button of the pack (white rounded square, `#747775` frame and
the "G"); the file stays unmodified and the page shows the 20×20 window of it that holds the "G",
the size the guidelines give for the "G" on a 40px button, while the button itself draws the white
background and the `#747775` border.

The Microsoft logo here is the corporate mark of the identity platform's sign-in button, not a
Microsoft Office icon (rule of `AGENTS.md`).
