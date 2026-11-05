# Design

## Context

See `proposal.md` for the motivation. What exists today (read in the code, not assumed):

- An avatar is a table row (`crates/board-model/src/definitions.rs`, function `avatar`) with a default face and a default role. Four rows: `avatar`, `avatarSlightlySmiling`, `avatarSmiling`, `avatarLead`, one tile each, in that order. Size 20 by 20, no resize (decision 0015).
- The document holds the **name** of the face (a file stem) and no image. The page owns the images: `src/app/icons/faces.ts` loads `assets/avatars/smyley/flat/*.svg` with `import.meta.glob` and offers `FACE_KEYS`, `hasFace` and `faceNode`. A face that the page does not know is drawn as the default face and kept through a save (spec `avatars`).
- The Face button of `src/app/AvatarToolbar.tsx` opens one grid of 125 faces in the secondary palette (`SubPalette`), 10 columns of 32 px.
- Tiles are drawn from the definition (`Tile.tsx`, `avatarLayer`), so a tile and its avatar cannot disagree.
- `kind.*` names and face names live in `src/i18n/` (`faces.ts` holds 2 x 125 names, with a unit test that every file has a name in both languages and no name repeats).
- Legacy kinds already exist: the old `turf` row is kept for old files, has no tile and is never a target (`legacy: true`).

Nothing here depends on the desktop shell: no `HostAdapter` call is added or changed. Files are read and written by the codec as before.

## Goals / Non-Goals

**Goals:**
- Robots that read at the size of the current avatars and that behave exactly like any avatar.
- Old files open unchanged; no change of the file format; no change to the Rust editor logic.
- A face picker that separates people from AI without hiding any face from any avatar.

**Non-Goals:**
- Photos, drawn people (DiceBear) and a team management feature (open question).
- A search in the grid, favorites, a "recent faces" row.
- A robot-specific disc, role or size.
- Re-sorting the non-human smileys of the Fluent set (alien, ghost, monkeys, cats): they stay in People (see Open Questions).

## Decisions

### D1: The robots are drawn for the project

Owner's criteria: open source or free of rights, readable at the size of the current avatars. Candidates looked at (licenses read on 2026-11-05):

| Candidate | License | Verdict |
|---|---|---|
| DiceBear Bottts and Bottts Neutral (Pablo Stanley) | "Free for personal and commercial use" ([DiceBear](https://www.dicebear.com/styles/bottts-neutral/), [definitions license](https://github.com/dicebear/definitions/blob/master/./LICENSE.md)) | Not an open license. `assets/README.md` already left these styles out for that reason. |
| Robohash sets 1 to 3 | CC BY 3.0 or 4.0 per set, attribution required ([repository](https://github.com/e1ven/Robohash)) | Attribution has no screen to live on (no About dialog), and the robots are full-body and detailed, so they do not read in a 14-unit face. |
| Fluent Emoji `robot` | MIT | One robot only: already bundled. |
| Lucide `bot`, Tabler `robot` | ISC, MIT | Monochrome line pictograms: they do not match the yellow flat smileys. |
| tosvg.com collections | Creative Commons, variant not stated per collection | Abstract icons, license to check per file. |

**Decision**: draw 12 robots for the project, in the flat style of the Fluent smileys. They are original work with no third-party obligation: no attribution, no share-alike, no third-party notice to ship. **Alternative kept open**: swap in Robohash later without any change of code, because the page only needs a folder of SVG named by stem.

The user validated this option, with 12 robots, on 2026-11-05.

### D2: Robot drawing rules, so that they read at 14 units

A face is drawn at about 70 % of the 20-unit disc, so **14 units on screen at zoom 1**. Rules for the 12 files (`assets/avatars/robots/robot-01.svg` to `robot-12.svg`):

- `viewBox="0 0 32 32"` like the Fluent faces, so that `faceNode` and the 70 % share work unchanged.
- One head per file, filling most of the square, flat fills, no gradient, no filter, no text.
- No stroke or detail thinner than 1.5 units of the 32-unit box (about 0.65 px at zoom 1): eyes, mouth and antenna are bold shapes.
- At least 4 distinguishing features among: head shape (round, square, rounded square, wide), eye layout (two dots, one visor, one cyclops eye, three eyes), mouth (grille, smile, flat line, none), antenna or ears, color. No two files share more than 2 of them, so that two robots next to each other in a diagram are told apart.
- Color: a small palette of metals and accents that stay distinct on the white Member disc and on the grey `#d8d8d8` Lead disc (grey heads are avoided on the Lead disc, checked in the contact sheet).
- The first robot, `robot-01`, is the most neutral one: it is the default face of the Robot tile.

Readability is checked by a contact sheet (the 12 robots next to 6 smileys, rendered at 14 and 20 px, on the white and on the grey disc) that the owner reviews. This is a visual judgement, so it is a task with an artifact and not an automated test.

### D3: A new kind `avatarRobot`; `avatarSmiling` becomes legacy

The third tile cannot keep the key `avatarSmiling` with a robot default face: the key would lie. A new row `avatarRobot` (name key `kind.avatarRobot`, default face `robot-01`, Member) takes the third place of the avatars. The row `avatarSmiling` stays in the table, **unchanged but with `in_palette: false` and `legacy: true`**, after the live avatar rows, exactly as the old `turf` row is kept. Effects:

- A file with an `avatarSmiling` avatar opens and draws as before; its toolbar works; no tile creates that kind.
- The table goes from 44 to 45 rows; the palette keeps its 28 tiles.
- Copy and paste of an old avatar keeps its kind (same path as any shape).
- The parity fixtures record `avatarSmiling` shapes and stay valid, so they are **not regenerated**.

Alternative rejected: keep `avatarSmiling` live and replace another tile. The owner chose the third tile, and the legacy row costs one line.

### D4: One lookup of faces, two lists for the grid

`faces.ts` loads both folders (`smyley/flat` and `robots`) into the same `sources` map, so `hasFace`, `faceNode`, the tile and the drawn avatar need no change: a stem is a stem. It adds the lists the grid needs:

- `AI_FACES`: the stems of `robots/` in order, then `robot` (the Fluent robot). 13 faces.
- `PEOPLE_FACES`: every other stem of `smyley/flat/`, alphabetical. 124 faces.
- `faceGroup(face)`: `'ai'` for a member of `AI_FACES`, `'people'` otherwise (including an unknown face).

`FACE_KEYS` is replaced by the two lists. The Fluent `robot` file stays in the smileys folder (files are unmodified copies of upstream, `assets/README.md`); only the page decides which tab shows it.

### D5: Tabs inside the existing secondary palette

The grid keeps `SubPalette` and gets a `tablist` row above it: two buttons with `role="tab"` and `aria-selected`, the face grid below as the `tabpanel`. State is local to the toolbar: `tab`, initialised from `faceGroup(session.face)` each time the palette opens, so that choosing a face and reopening shows the tab of the new face. Pressing a tab only sets `tab`: it sends nothing to the gateway, so there is no history entry and no change of the document.

Both tabs use the same 10-column grid of 32 px, so the width of the palette does not change between tabs; only its height does (13 faces make 2 rows, 124 make 13). `data-testid`s: `avatar-face-palette` (unchanged), `avatar-face-tab-people`, `avatar-face-tab-ai`, `avatar-face-<stem>` (unchanged, now also for robots).

### D6: Names and the unit test

`FACE_NAMES` gets 12 more entries per language. The English names describe the drawing ("Round robot", "Visor robot"...), and the French ones are written by the editor like the 125 others. The owner decided on 2026-11-05 not to review them and to trust the editor, as for the human smileys. The existing unit test (every file has a name in both languages, no name repeats within a language) is extended to read both folders. New dictionary keys: `kind.avatarRobot` ("Robot avatar" / "Avatar robot"), `avatar.tabPeople` ("People" / "Humain"), `avatar.tabAi` ("AI" / "IA"). `kind.avatarSmiling` stays in the dictionaries for the legacy kind (it can still be read in a legend or an error).

### D7: Licensing

The 12 SVG are original work of the project and carry **the license of the project code, `MIT OR Apache-2.0`** (decision 0004, copyright (c) 2026 Marc Dugué), chosen by the owner on 2026-11-05 over CC0. The root files `LICENSE-MIT` and `LICENSE-APACHE` already cover them, so `assets/avatars/robots/LICENSE.txt` is a short pointer to them, and `assets/README.md` gets a row for the set. Nothing is added to `THIRD_PARTY_NOTICES` (no third-party work). Alternative rejected: CC0, which the DiceBear styles in the same folder use, because the owner prefers one license for what the project wrote.

### D8: Undo, save, export

No new gesture is introduced: creating the robot is the existing "arm a tile and click" (one step), choosing a face is the existing Face step. The change still adds e2e tests that a robot face choice is one undo step and one redo step, and that a robot survives save and open. The export draws faces through the same figure path as the canvas, so robots appear in SVG and PNG exports without a change; a test checks it.

## Risks / Trade-offs

- [The drawings do not read at 14 units] → rules of D2, a contact sheet at 14 and 20 px on both discs reviewed by the owner before the apply is declared done, and the drawings can be iterated without touching code.
- [Own drawings look amateur next to Fluent] → same viewBox, same flat style and bold shapes; swapping the folder for another collection stays possible (D1).
- [Page bundle grows] → 12 small SVG (under 1 KB each, rough estimate) against the 0.5 MB limit of decision 0015; measured and written in the decision at the end.
- [An older version of the app opens a file with `robot-05`] → it already draws an unknown face as the default face and keeps the name (spec `avatars`): no data loss, only a different picture until the file is opened again in this version.
- [People tab still holds alien, ghost, cats] → accepted by the owner; moving them is a later one-line list change (D4).
- [13 faces in the AI tab leave a mostly empty second row] → accepted for a stable width; revisit if the owner adds robots.

## Migration Plan

None for data: no file format change, `avatarSmiling` stays readable (D3). Rollback is a revert of the pull request; documents saved with `robot-NN` faces then show the default face and keep the name.

## Open Questions

None blocking. Decided by the owner on 2026-11-05: the license of the robot set is the license of the project code, the non-human smileys stay in People, the names are not reviewed. Whether the non-human smileys move to another tab later is deferrable: a change of the two lists in `faces.ts` and of the tab counts in the spec.
