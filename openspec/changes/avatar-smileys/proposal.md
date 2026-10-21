# Proposal

## Why

A practitioner still cannot put people on the diagram. In every unFIX schema a Crew or a Forum shows who is in it: a round avatar on a white disc, and a grey disc with a double ring for the person who leads (P1, P2 in `unfix/02-lire-le-schema.md`; the kit draws a smiley, H1 in `unfix/17-regles-implicites.md`). The editor has no such shape, and its layer ranks 80 and 90 were kept free for it (decision 0014). The smiley set is already in the repository (`assets/avatars/smyley/`, Fluent Emoji Flat, the set whose faces match the kit; license in `assets/README.md`).

## What Changes

- Add one new kind, the **avatar**: a small round shape holding a smiley on a disc, a member of a Base like a Crew or a Forum, drawn in front of the Crews (layer rank 80). It is a new row of the table of definitions; the rules of interaction do not change.
- Add a palette tile for it, in a new **Avatars** family, showing the default smiley. A click on the canvas creates one (same armed-tool gesture as every other kind).
- Add the **avatar toolbar**: when exactly one avatar is selected, a small toolbar appears above it (below when there is no room), like the text formatting toolbar. It holds four icon buttons:
  - **Face**: opens a grid of all 125 smileys of the set; a click on one changes the face.
  - **Role**: switches between Member (white disc, as in the kit) and Lead (light grey disc with a double ring, as in the kit) (P2, H2).
  - **Name** (pencil): opens the name field.
  - **Delete**.
- Give the avatar **one size, 40 by 40 document units, and no resize**: it has no handles and nothing changes its size.
- Add the **name** of an avatar: a one-line plain text written under the disc. It is created only when the user first writes it, by the pencil or by a double click on the avatar (or Enter on the selected avatar): an avatar never named has no text and draws nothing under it. A name emptied again goes back to "no name". While the name exists it is **clickable**: a press on its letters selects the avatar and a drag moves it, like the disc; a double click on it opens the field. The clickable box is the **real extent of the drawn text**, not an invisible field: the page measures the text and tells the core (a new input, `TextExtent`), which keeps it as transient state.
- Make every avatar gesture one undo step: create, change face, change role, write or change the name, delete.
- Write the avatar in the file: its face and its role are saved and read back; the name is the `text` of the shape, as for any shape.
- Translate the avatar controls, and the names of the 125 faces (tooltips and accessible names of the picker), in French and in English.

Chosen with the owner (2026-10-21): the role has two states only, as in the kit (no choice of disc color in this change); the name is plain text on one line, with no formatting toolbar; the size stays the default 40 and there is no resize for now; the name is clickable when it exists, over the real extent of its text (2026-10-21).

Out of this change (later changes, suggested): copy and paste or duplication of an avatar (the editor has no copy and paste yet; P4 says one person may appear in several Crews); photos and other image sets; a colored disc; searching the faces by keyword; evenly spaced avatars inside a Crew bar (P3); stars, badges, the Captain and Chair markers other than the lead disc.

## Capabilities

### New Capabilities

- `avatars`: the avatar kind and how it is drawn (disc, role, face), its creation, the avatar toolbar (face, role, name, delete), the name under the avatar, and the undo steps of its gestures.

### Modified Capabilities

- `shape-definitions`: the palette lists 24 kinds; a definition may also say that the kind is an avatar (default face, discs) and that its text sits under the shape as plain text on one line.
- `unfix-shapes`: the layer rank 80 is now used by the avatar; 90 stays reserved.
- `icon-toolbar`: the palette gets an Avatars family with one tile, between the Crews and the Post-it.
- `document-file`: the face and the role of an avatar travel in `document.json`; a document with no avatar is unchanged.
- `i18n`: the avatar controls and the face names are translated; the name written under an avatar is content and is not.

## Impact

- `assets/avatars/smyley/flat/` (125 SVG, about 0.3 MB, MIT): bundled in the page as text, like the pictograms. The Fluent Emoji license notice must travel with the build (`assets/README.md`). **To confirm by the owner before shipping**: `assets/README.md` asks to confirm that Fluent Emoji (Microsoft, MIT, not an Office icon) suits the project given the Boundaries of `AGENTS.md`.
- `crates/board-model`: `Shape` gains an optional `avatar` (face, lead), `ShapeDef` gains an `avatar` part and `TextSpec` a placement and a plain flag, a new `avatar` row, a new `Family` value. Data only.
- `crates/board-core`: inputs to change the face, change the role, edit the selection and delete the selection (the last two also behind Enter and Delete); history entries use the existing modify and remove operations; creation sets the default avatar data; the hit test adds the measured box of the name of a named avatar; a new input `TextExtent` carries the measure of a drawn text from the page, and the delta lists the shapes whose text the page must measure (the same pattern as `TextMeasured` and `resizing`). A new parity fixture `avatars`.
- `crates/board-wasm`: nothing beyond the generated types.
- `src/app/board/`: the scene draws the disc, the ring and the face and the name under the disc; the gateway exposes the selected avatar and its commands, and measures the names the core asks for.
- `src/app/`: the avatar toolbar and the face picker, the plain mode of the name editor, the new tile.
- `src/i18n/`: new keys in `en.ts` and `fr.ts`, and a table of face names in both languages.
- E2E tests named after the scenarios; existing tests that count the tiles (23) or the families move to 24 and the new order.
- No compatibility work: the field is optional, files with no avatar read as before.
