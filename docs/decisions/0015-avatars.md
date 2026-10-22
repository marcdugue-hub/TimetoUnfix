# 0015 - Avatars: a smiley on a disc, its toolbar, and a name that is clickable

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" and of the French face names (change `avatar-smileys`, 2026-10-21). The owner decided before the design: two roles only (Member and Lead, as in the kit), a one-line plain-text name, a fixed size with no resize, and a name that is clickable over the real extent of its text. The owner confirmed on 2026-10-21 that Fluent Emoji (Microsoft, MIT, not the Office icon library) suits the project. On 2026-10-22 the owner asked for smaller avatars (issue #32, change `smaller-avatars`): a created avatar is 20 by 20 instead of 40 by 40, its name is drawn at font 8 instead of 12, and an avatar stored in a file keeps its written size (no migration).

## Context

After 0014 a practitioner could draw Bases, Forums, Crews and Turfs but not the people in them, although every unFIX schema shows who is in a Crew or a Forum (P1, P2, P5 in `unfix/02-lire-le-schema.md`; H1, H2 in `unfix/17-regles-implicites.md`). The ranks 80 and 90 were kept free for them.

## Decision 1: an avatar is a row, and its face and role are data of the shape

The table holds 24 rows. The `avatar` row is a Member, an ellipse, layer 80, 20 by 20 (40 by 40 before `smaller-avatars`), with no `resize` part (so no handle exists and nothing else writes its size). `ShapeDef` gains an `avatar` part (default face, disc fills, ring, share of the disc taken by the face) and `TextSpec` gains `placement` (`inside`, or `below { gap, width }`) and `plain`. `Shape` gains an optional `avatar { face, lead }`: `lead` is written only when true, a shape that is not an avatar writes no field, so a document with no avatar is written exactly as before. The model holds the name of the face (the file stem of `assets/avatars/smyley/flat/`) and no image; a face the page does not know is drawn as the default face and kept through a save. No rule names the avatar: move, delete, layer and undo come from the definition.

## Decision 2: four inputs, one history entry each

`SetAvatarFace`, `SetAvatarLead`, `EditSelection` and `DeleteSelection` act on the selection. The first two reuse `Op::Modify` and do nothing for another kind, for a selection of two, or for a value the avatar already has. The last two share the code of Enter and Delete, so the log never says a key was pressed that was not. All four are ignored while a text is open. `Delta.dragging` tells the page when a drag runs, so that it hides the toolbar until the drop.

## Decision 3: the name is the `text` of the shape, plain, under the disc

The name is the existing `text` and the existing `CommitText`; it is absent until written, and emptying it removes it. The editor of a `plain` kind is built from a document, a paragraph and text only: no mark, no block, no alignment; Enter ends the edit, a pasted line feed becomes a space; the codec escapes the characters of the format, so `*a* # [b](c)` stays as typed. The formatting toolbar is not mounted. The text area, the drawn text and the editor all use `textArea` (`src/app/text/area.ts`).

## Decision 4: the page tells the core how big a drawn name is (`TextExtent`)

The name is clickable over the real extent of its letters, which only the page can measure (fonts depend on the machine, 0013 D4). `Delta.measure` lists the shapes whose text the page must measure (a kind with `placement: below`, a text that is new: a seed, an open, a commit, an undo, a redo); the page answers with `Input::TextExtent` in the same task, so the answer is data in the log and a replay needs no layout. The core keeps it as transient state (not in the document, not saved, not an undo step), uses it only while the text it was measured for is the current one, and drops it with the shape. The hit test of a kind whose text is below adds that box. The selection outline and the footprint stay the disc. The mechanism is general: any kind that later draws text outside its box asks the same way.

## Decision 5: the toolbar and the grid are page components

The toolbar (Face, Role, Name, Delete) appears when exactly one avatar is selected, nothing is dragged and no text is open; the Face button shows the current smiley and opens a grid of the 125 faces (current one pressed, scroll, keyboard, Escape closes the grid only, a press outside closes it, a press on the language control leaves it open). Each button sends one input. A press on a button keeps the focus on the board. Glyphs: Lucide 0.517.0 (`user`, `crown`, `pencil`, `trash-2`) recorded in `assets/pictos/README.md`.

## Decision 6: licensing

Fluent Emoji Flat is MIT. The faces are bundled in the page, so the build ships `THIRD_PARTY_NOTICES` (a Vite plugin emits it from `assets/avatars/smyley/LICENSE-fluentui-emoji.txt`). There is still no About screen.

## Values chosen by the editor (not unFIX facts)

Size 20 by 20 for a created avatar (40 by 40 when this decision was written; an avatar read from a file keeps the size written in it, no migration and no format change, `smaller-avatars` 2026-10-22); the Lead disc `#d8d8d8` and the Member disc `#ffffff` (from the kit); the double ring (black, 1.0 wide, the outer on the edge, the inner 2 inside, adjusted for the 20-unit disc and checked against `unfix/images/kit/kit-avatars-p1.png`); the face at 70 % of the disc; the name under the disc (gap 4, field 96 wide, one line, font 8, black, centered); the choice of `crown` for the Lead glyph. These are editor values, not unFIX rules: `unfix/02-lire-le-schema.md` establishes no absolute size ("Not established"). The 125 French face names are written by the editor, close to the Unicode names in French, and are **to review by the owner** (`src/i18n/faces.ts`; a change touches only that file).

## Measures

Page bundle, `npm run build`: JavaScript 655.4 kB before and 994.1 kB after (+0.34 MB raw, 205.8 kB to 306.4 kB gzip), of which the 125 faces are about 0.3 MB; WebAssembly 780.0 kB to 861.6 kB. Below the 0.5 MB limit of the design, so the faces stay loaded eagerly. Opening the grid of 125 faces in Chromium takes 30 to 45 ms to the second frame (one outlier at 103 ms).

## Consequences

- The parity fixture `avatars` records a creation, a face, a role, a name with its `textExtent`, a move, a click on the name, an edit, a delete, undo and redo; it replays bit for bit natively, in Chromium and in WebKit, and the five older fixtures are unchanged.
- Out of this change: copy and paste of an avatar (P4), photos and other image sets, a colored disc, a search in the grid, the placement of avatars in a Crew bar (P3), stars and badges.
