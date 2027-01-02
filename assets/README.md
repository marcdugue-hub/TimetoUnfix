# Assets

Images used or considered by the editor, with the license of each set. Read this file before adding, bundling or redistributing anything from this folder.

| Folder | Content | License |
|---|---|---|
| [`pictos/`](pictos/README.md) | Placeholder pictograms for Base, Turf, Crews and Forums, and the glyphs of the toolbar (among them the three vertical alignments of a label, Lucide `align-vertical-justify-start`, `-center` and `-end`, ISC, the strikethrough button, Lucide `strikethrough`, ISC, the padlock of a locked element, Lucide `lock` and `lock-open`, ISC, and the Share command, Lucide `share-2`, ISC) and the Post-it tile | ISC (Lucide), MIT (Tabler) |
| [`cards/`](#official-unfix-cards) | The official unFIX cards, English (82) and French (79), eight decks, 740 by 740 PNG, copied unchanged from `docs/business_needs/unfix/cartes/`. **Bundled in the application** (loaded on demand; the build ships their notice in `THIRD_PARTY_NOTICES`) | CC BY-NC-SA (unFIX / M3K) |
| `avatars/smyley/` | Fluent Emoji faces, `flat/` and `color/` styles, 125 faces. **Bundled in the application** (`flat/` only; the build ships the notice as `THIRD_PARTY_NOTICES`) | MIT |
| `avatars/twemoji/` | Twemoji faces, same 125 faces | CC BY 4.0 (attribution required) |
| `avatars/openmoji/` | OpenMoji faces, same 125 faces | **CC BY-SA 4.0** (attribution and share-alike) |
| `avatars/noto-emoji/` | Noto Emoji faces, same 125 faces | Apache-2.0 |
| `avatars/dicebear/` | Drawn people avatars, 4 styles x 24 samples | CC0 1.0 (no obligation) |
| `avatars/robots/` | Twelve robot faces drawn for the project, `robot-01` to `robot-12`. **Bundled in the application** (the AI tab of the face grid) | MIT OR Apache-2.0 (the license of the project code) |
| `tooling/build/icon.svg` | The icon of the application, "the bars over the Base": an original drawing of the project (no unFIX logo, no pictogram of `pictos/`, no Microsoft Office icon), in the Crew colors of the visual norm. **Bundled in the application** (the icon files generated from it, see below) | MIT OR Apache-2.0 (the license of the project code) |
| [`brands/`](brands/README.md) | The marks of the sign-in providers: the Google "G" and the four-square Microsoft logo, the providers' official files unmodified, for their sign-in buttons only (decisions 0137, 0140). **Bundled in the application** (as image files of the page) | Trademarks of Google and Microsoft, used as their sign-in button guidelines allow; not an open license |
| [`fonts/`](#fonts) | Licenses of the four bundled text fonts: Inter, Lora, Caveat, JetBrains Mono, and, in `selawik/`, the Selawik font of the Microsoft sign-in button. **Bundled in the application** (`@fontsource/*`, latin woff2 only). With Roboto, the font of the Google sign-in button (its license comes from `@fontsource/roboto`), the build ships the six notices in `THIRD_PARTY_NOTICES` | SIL OFL 1.1 |
| [`fonts/selawik/`](fonts/selawik/README.md) | Selawik Semibold (`selawksb.woff2`), Microsoft's open stand-in of Segoe UI, for the label of the "Sign in with Microsoft" button (decision 0140), with its `LICENSE.txt`. **Bundled in the application** (self-hosted, no npm package exists) | SIL OFL 1.1 |

Rules of the project (see `AGENTS.md`): official unFIX images are documentation only and are never bundled, except the official cards in `assets/cards/` (decision 0027); Microsoft Office icons are never used.

## What each license requires

| Set | Keep the license text | Credit the authors | Share-alike | Notes |
|---|---|---|---|---|
| Lucide, Tabler (pictos) | yes | no | no | See `pictos/README.md` |
| Fluent Emoji (`smyley/`) | yes, with the copyright line | no | no | MIT. The notice must travel with copies of the files |
| Twemoji | yes | **yes** | no | CC BY 4.0. A mention in a README, an About or Legal screen is accepted by the maintainers |
| OpenMoji | yes | **yes** | **yes** | CC BY-SA 4.0. Adapted artwork must be released under the same license |
| Noto Emoji | yes | no | no | Apache-2.0. Keep the license; state any change you make to a file |
| DiceBear styles | no | no (courtesy only) | no | CC0 1.0 |
| Robot faces (`robots/`) | the project license applies | no | no | Original work, no third-party obligation |
| Official unFIX cards (`cards/`) | yes | **yes** | **yes**, and non-commercial | CC BY-NC-SA. The attribution travels with every card on the board (a banner drawn under it) and in the exports; see [Official unFIX cards](#official-unfix-cards) |
| Inter, Lora, Caveat, JetBrains Mono (`fonts/`) | yes, with the copyright line | no | no | SIL OFL 1.1. A copy of the license ships with the files and in `THIRD_PARTY_NOTICES`; the fonts are never modified and never sold on their own |
| Roboto (`@fontsource/roboto`), Selawik (`fonts/selawik/`) | yes, with the copyright line | no | no | SIL OFL 1.1, fonts of the sign-in buttons (decision 0140). Selawik is a Reserved Font Name: the file ships unmodified under its own name |

### Attribution text, ready to paste

Needed in the About or Legal screen of the app (and in any release notes) as soon as one of these sets ships in the application or in an export template:

- **Twemoji**: "Emoji graphics from Twemoji (https://github.com/jdecked/twemoji), licensed under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/". The upstream repository gives no copyright line for the graphics, only the license, so no author name is stated here.
- **OpenMoji**: "All emojis designed by OpenMoji, the open-source emoji and icon project. License: CC BY-SA 4.0: https://openmoji.org/" (wording suggested by the OpenMoji README)
- **Fluent Emoji**: "Fluent Emoji, Copyright (c) Microsoft Corporation, MIT License". No visible credit is required, the license text must be kept next to the files.
- **Noto Emoji**: "Noto Emoji, Copyright 2013 Google, Inc., Apache License 2.0" (line taken from the upstream `2D/svg/LICENSE`)

### Points to settle before shipping a set

- **OpenMoji and share-alike.** The app code is meant to be permissive (MIT or Apache-2.0, ADR 0004). Bundling CC BY-SA artwork keeps that artwork under CC BY-SA, and any modified copy too. Whether this also reaches a diagram exported with those faces is a legal question this repository does not answer. Safest default: do not bundle OpenMoji unless the owner accepts share-alike on the assets.
- **Attribution and exports.** For Twemoji (and OpenMoji), a diagram that embeds the faces redistributes the artwork. Where the credit lives for an exported file (footer, document metadata, nothing) is a product decision.
- **Fluent Emoji is by Microsoft but is not an Office icon.** It is a separate open-source project under MIT (`github.com/microsoft/fluentui-emoji`). The ban on Microsoft Office icons in `AGENTS.md` and ADR 0004 targets the Office icon library, whose license forbids redistribution. **Confirmed by the owner on 2026-10-21** (avatar-smileys): the distinction suits the project, and `smyley/flat/` ships with the application.

## Avatars

### Why these sets

The unFIX visual kit draws a person as a yellow smiley on a white disc (rule P1 in `docs/business_needs/unfix/02-lire-le-schema.md`). The faces of the kit (`docs/business_needs/unfix/images/kit/kit-avatars-p1.png`) have the same shapes and the same yellow, `#ffb02e`, as the **Fluent Emoji "Flat"** style. That match is observed, not confirmed by unFIX: it is the reason `smyley/flat/` is the default set, since it reproduces the kit without any visual translation.

The avatar content is free in practice (smileys, photos, illustrations): see rule H1 in `docs/business_needs/unfix/17-regles-implicites.md`.

### Emoji sets (`smyley/`, `twemoji/`, `openmoji/`, `noto-emoji/`)

- Same 125 faces in every set, **same file name** (`grinning-face.svg`), so a set can be swapped for another one. `smyley/index.json` maps each file name to its Unicode sequence, glyph and keywords.
- Selection: the faces of the Unicode group "Smileys & Emotion" (names containing "face"), plus star-struck, rolling on the floor laughing, exploding head, ghost, alien, alien monster, robot, ogre, goblin, skull, the three monkeys and the cat faces. Hearts and symbols are left out.
- Not downloaded: the 3D and High Contrast styles of Fluent Emoji, the people and body emojis with skin tones (the kit does not use them), the PNG renderings.

| Folder | Style | Upstream | Revision | Path in upstream |
|---|---|---|---|---|
| `smyley/flat/` | Fluent Emoji Flat (flat fills, `#FFB02E`) | `microsoft/fluentui-emoji` | `1ffb34c752ec` (2026-08-24) | `assets/<Name>/Flat/*_flat.svg` |
| `smyley/color/` | Fluent Emoji Color (gradients) | same | same | `assets/<Name>/Color/*_color.svg` |
| `twemoji/` | Twemoji | `jdecked/twemoji` | `b6b55fef1e86` (2026-06-01) | `assets/svg/<codepoints>.svg` |
| `openmoji/` | OpenMoji color | `hfg-gmuend/openmoji` | `aeb8bb3a59e2` (2026-08-12) | `color/svg/<CODEPOINTS>.svg` |
| `noto-emoji/` | Noto Emoji color | `googlefonts/noto-emoji` | `e20cbc2bbec1` (2026-09-24) | `2D/svg/emoji_u<codepoints>.svg` |

Files are unmodified copies of upstream, only renamed. Each folder holds its license (`smyley/LICENSE-fluentui-emoji.txt`, `twemoji/LICENSE-GRAPHICS.txt`, `openmoji/LICENSE.txt`, `noto-emoji/LICENSE.txt`).

Rough sizes (SVG text): Fluent flat 0.3 MB, Fluent color 1.7 MB, Twemoji 0.2 MB, OpenMoji 0.3 MB, Noto 0.7 MB.

### Robot faces (`robots/`)

Twelve robots for the AI agents of a diagram, drawn for the project (change `robot-avatars`, decision 0058) in the 32 by 32 box of the Fluent faces, so that the page draws them the same way (the face takes about 70 % of the disc). Flat fills, bold shapes, nothing thinner than 1.5 units of the box: each one reads in a face 14 units wide, the size of a face in a 20-unit avatar. They differ by head shape, eyes, mouth, ears or antenna and color, so that two robots side by side are told apart, on the white Member disc as on the grey Lead disc. `robot-01` is the most neutral one: it is the face of the Robot avatar tile. File names are the stems the document stores (`robot-05`); the page lists them in the AI tab with the Fluent `robot` face. They carry the license of the project code (`robots/LICENSE.txt`), chosen by the owner on 2026-11-05 over CC0.

No existing collection met both "open license" and "readable at that size": DiceBear Bottts (Pablo Stanley) is "free for personal and commercial use", which is not an open license; Robohash is CC BY with the attribution to carry, and its robots are too detailed for 14 units.

### Drawn people (`dicebear/`)

Illustrated faces for people who do not want a smiley. Generated from the styles of the DiceBear collection (library MIT, styles CC0), seeds `unfix-01` to `unfix-24`, regenerated with `dicebear/generate.cjs`.

| Folder | Style | Author |
|---|---|---|
| `lorelei/` | Black line portraits | Lisa Wischofsky |
| `notionists/` | Black line portraits, Notion style | Zoish |
| `open-peeps/` | Colored hand-drawn faces | Pablo Stanley |
| `thumbs/` | Abstract colored smiley blobs | DiceBear |

These styles are square images that fill their frame: crop them round, as the unFIX disc, when they are placed in a diagram.

DiceBear styles **not** downloaded, because they impose a condition:

| Styles | License | Condition |
|---|---|---|
| adventurer, adventurerNeutral, bigEars, bigEarsNeutral, bigSmile, croodles, croodlesNeutral, dylan, funEmoji, micah, miniavs, personas, toonHead | CC BY 4.0 | credit the author of each style |
| avataaars, avataaarsNeutral, bottts, botttsNeutral | "Free for personal and commercial use" (author's own terms) | not an open license; read the terms before any use |

The remaining CC0 styles (glass, identicon, initials, pixelArt, pixelArtNeutral, rings, shapes) are abstract or text-based and were not downloaded. `initials` could replace a photo with the person's initials at no cost.

### Photos

No photo is provided. A photo of a person is personal data: when the editor lets users import photos, the document file will carry them and must be handled as such (sharing, export). This is a product question, tracked in `docs/open-questions.md`.

## Fonts

The text of a shape takes the system font of the interface or one of four fonts bundled with the
application (`text-style`). They come from the `@fontsource/*` packages (5.3.0) as latin woff2
files only, declared in `apps/editor/src/app/text/fonts.css` and emitted by Vite into the page: nothing is
loaded from the network.

| Folder | Content | License |
|---|---|---|
| `fonts/LICENSE-inter.txt` | Inter, sans | SIL OFL 1.1 |
| `fonts/LICENSE-lora.txt` | Lora, serif | SIL OFL 1.1 |
| `fonts/LICENSE-caveat.txt` | Caveat, handwriting | SIL OFL 1.1 |
| `fonts/LICENSE-jetbrains-mono.txt` | JetBrains Mono, mono | SIL OFL 1.1 |

Each file is the `LICENSE` of the matching `@fontsource` package, unmodified. The build reads the
four of them and appends one titled block per font to `THIRD_PARTY_NOTICES`, which ships with the
package (decision 0019, spec `desktop-packaging`). The woff2 files themselves are build outputs:
they are not committed here, and the npm packages are devDependencies that never ship.

Total shipped: 14 faces, about 375 KiB of woff2 plus a small stylesheet (sizes in the `text-style`
design, D3).

The two sign-in buttons of the online mode have a font of their own (decision 0140), declared in
`apps/editor/src/app/theme/providers.css` and fetched only when a sign-in button is drawn: **Roboto** Medium
(500) for Google, from `@fontsource/roboto` (5.3.1, OFL-1.1, latin woff2), and **Selawik**
Semibold (600) for Microsoft, Microsoft's open, metric-compatible stand-in of Segoe UI (which
cannot be redistributed), self-hosted in `fonts/selawik/` from release 1.01 of
https://github.com/microsoft/Selawik with its `LICENSE.txt` (SIL OFL 1.1). Neither is ever loaded
from Google's servers.

## Application icon

`tooling/build/icon.svg` is the source of truth and original work of the project (chosen by the owner on 2026-11-04, decision 0064), under the license of the code. `npm run build:icon` (`tooling/scripts/build-icon.ts`, Chromium from `@playwright/test`, no other dependency) generates from it, and only from it, `tooling/build/icon.png` (1024 by 1024), `tooling/build/icons/<n>x<n>.png` (16 to 1024, the set Linux reads), `tooling/build/icon.ico` (16 to 256, Windows) and `tooling/build/icon.icns` (macOS). The generated files are committed; running the script twice changes nothing.

## Official unFIX cards

- **What**: `cards/en/<deck>/` (82 PNG) and `cards/fr/<deck>/` (79 PNG), eight decks (Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options, Time Commitments), 740 by 740 pixels, the file names of `docs/business_needs/unfix/cartes/`. The Dutch Base Types (`nl/`) and the card backs (`dos/`) are **not** bundled. The three blank Role Attributes cards have no French file.
- **Origin**: the unFIX training material (Miro export) and the French pattern library (unFIX x BeTomorrow), as described in `docs/business_needs/unfix/cartes/README.md`. Author and copyright holder: unFIX / M3K. License: **CC BY-NC-SA** (attribution, non-commercial, share-alike); the terms apply to the cards, not to the application code (decision 0004, 0027).
- **Bundled** (owner's decision 0027, which amends 0004): copied byte for byte with `cp -p` (no optimizer was installed: `oxipng`, `optipng` and `zopflipng` were not found; a lossy pass is never allowed). 161 files, 40,649,539 bytes (38.8 MiB), the largest 659 KB. They are loaded on demand, never with the page, and travel in `temp/dist/` and so in every package (the unpacked macOS app grows from 266,284 KB to 306,800 KB, +15 %: decision 0055).
- **Attribution text, ready to paste**: "Official unFIX cards, (c) M3K, CC BY-NC-SA (https://unfix.com/)". The application prints "Official unFIX card · © M3K · CC BY-NC-SA" ("Carte officielle unFIX · © M3K · CC BY-NC-SA") on a banner under every card on the board and in the exports; it cannot be hidden. The Help dialog credits the cards, and `THIRD_PARTY_NOTICES` carries their notice.
- **Warning**: the pictograms printed on the cards appear to come from the Microsoft Office icon library. The cards are shipped as images only and the application never reuses those pictograms (decision 0004, 0027). The owner reviewed this on 2026-12-02 and made the repository public with the cards (decision 0099).
