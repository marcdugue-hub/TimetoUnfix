# 0058 — Robot avatars: a drawn set, a third tile, a People tab and an AI tab

- **Date**: 2026-11-05
- **Status**: Accepted (owner's brief of 2026-11-05 and his answers to the questions of the proposal)
- **Change**: `robot-avatars`
- **Builds on** 0015 (avatars) and 0004 (licensing and assets)

## Context

A facilitator who draws a team often has AI agents in it next to the people, and every avatar was a
human-looking smiley. The owner asked for robot avatars that read at the size of the current
avatars, one of the four avatar tiles replaced by a robot, the same behavior as any avatar, and a
face picker with two tabs (people, AI). The face of an avatar is a name in the document (0015), so
the images are the page's business and the file format does not change.

## Decisions

1. **The robots are drawn for the project (D1).** Twelve flat drawings in the 32 by 32 box of the
   Fluent faces (`assets/avatars/robots/robot-01.svg` to `robot-12.svg`), bold shapes only, checked
   on a contact sheet at 20 and 40 px on the white and the grey disc. *Rejected*: DiceBear Bottts
   (Pablo Stanley, "free for personal and commercial use", not an open license, already left out by
   `assets/README.md`), Robohash (CC BY, attribution to carry with no About screen, robots too
   detailed for a 14-unit face), Lucide `bot` and Tabler `robot` (monochrome pictograms that do not
   match the yellow smileys). Swapping the folder for another collection later needs no code.
2. **The robots carry the license of the project code (D7).** `MIT OR Apache-2.0` (0004), chosen by
   the owner over CC0; `assets/avatars/robots/LICENSE.txt` points to `LICENSE-MIT` and
   `LICENSE-APACHE`. Nothing is added to `THIRD_PARTY_NOTICES`: there is no third-party work.
3. **A new kind `avatarRobot`; `avatarSmiling` becomes legacy (D3).** The third tile creates a
   Member with the face `robot-01`. The old row `avatarSmiling` stays in the table with no tile
   (`legacy`, not in the palette), as the old `turf` row does, so every file written before opens,
   edits and saves unchanged and the parity fixtures are not regenerated. The table holds 45 kinds,
   28 of them with a tile.
4. **One lookup of faces, two lists (D4).** `faces.ts` loads the smileys and the robots into the
   same lookup (`hasFace`, `faceNode` unchanged for the canvas, the tile and the export) and lists
   `AI_FACES` (the 12 robots, then the Fluent `robot`: 13) and `PEOPLE_FACES` (the other 124
   smileys). `faceGroup` answers which tab holds a face, People for an unknown one. The Fluent
   `robot.svg` stays in its folder (files are unmodified upstream copies): only the page decides
   which tab shows it.
5. **Tabs inside the existing secondary palette (D5).** A `tablist` of two buttons above one
   `tabpanel` grid, local state initialised from the face of the avatar each time the grid opens, a
   tab press sends nothing to the core (no step in the history). Both tabs use the same 10-column
   grid, so the width does not change; the height does (the grid is about 500 px tall on the People
   tab, so an avatar must lie lower in a 720-px window for it to open above the toolbar). Test ids
   `avatar-tab-people` and `avatar-tab-ai`: they must not start with `avatar-face-`, the prefix the
   grid tests count the faces by. Any face can be given to any avatar, whatever its role.
6. **Names (D6).** The 12 robot names (English descriptions of the drawings, French names written by
   the editor) and the keys `kind.avatarRobot`, `avatar.tabPeople`, `avatar.tabAi` are in the
   dictionaries; the owner decided on 2026-11-05 to trust the editor and not to review the names,
   as for the smileys.
7. **No new gesture (D8).** Creating the robot and choosing a face are the existing gestures, one
   undo step each; e2e tests pin it, and a robot survives a save and an open and appears in an SVG
   export like a smiley.

## Values chosen by the editor (not unFIX facts)

12 robots; the 124 and 13 split of the tabs; the drawings (heads, eyes, colors); the first robot,
`robot-01`, as the face of the tile; the names of the robots. `unfix/` is silent on all of it
(`H1` and `H2` in `unfix/17-regles-implicites.md`: the image of an avatar is free).

## Measures

Page bundle, `npm run build` (change vs `main`): JavaScript 1,166.63 kB before and 1,176.01 kB
after (+9.38 kB raw; 351.10 kB to 353.10 kB gzip, +2.0 kB), WebAssembly 1,823.93 kB to 1,825.27 kB.
The 12 SVG are 6,288 bytes of source. Far below the 0.5 MB limit of 0015, so the robots are loaded
eagerly like the smileys.

## Consequences

- No file format change, no change of the editor logic: only a row of the table (and its legacy
  twin), a second folder of faces, tabs in the avatar toolbar and dictionary entries.
- A file with a robot face opened by an older version draws the default face and keeps the name
  (0015): no data loss.
- Out of this change: photos and drawn people (open question), a search in the grid, a robot
  specific disc or role, moving the non-human smileys (alien, ghost, monkeys, cats) out of People.
