# 0057 — The palette in the owner's order, the Import image button in the palette

- **Date**: 2026-11-05
- **Status**: Accepted (owner's brief of issue #127)
- **Change**: `palette-order` (issue #127)
- **Builds on** 0051 (Legend button, a command in the palette), 0055 (Cards button) and the image
  import (`image-import`)

## Context

The palette listed its groups as Base and Turf, Forums, Crews, Notes, Avatars, Annotations, and the
Insert image button sat in the File group of the top bar although it puts something on the board,
like the Legend and Cards buttons that live in the palette. The owner decided (2026-11-04) the order
in which he builds a diagram: Bases and Turfs, Crews, Forums, Avatars, Annotations, Facilitation
tools, the Import image button being the last facilitation tool. A later change (`shapes-core`) adds
a Shapes group after them. The old records of this folder keep saying "Notes group": they are
history.

## Decisions

1. **One ordered list of data, buttons included (D1).** `GROUPS` in `src/app/paletteGroups.ts` is
   `baseTurf`, `crew`, `forum`, `person`, `annotation`, `facilitation`; a group has a `commands`
   list (`facilitation`: `legend`, `cards`, `importImage`). `Palette.tsx` keeps a table from a
   command id to its test id, label key, icon and handler and renders `group.commands` after
   `group.tiles`. A new group (Shapes) is one row of `GROUPS`, a new button one id and one table
   entry. *Rejected*: the three buttons hard-coded in `Palette.tsx` (the order of the buttons would
   not be testable without a browser).
2. **The Notes group is renamed Facilitation tools (D2).** Key `facilitation`, test id
   `palette-group-facilitation`, label `palette.family.facilitation` ("Facilitation tools" /
   "Outils de facilitation"); `palette.family.note` is removed. The family of the table stays
   `note`. The French wording is the plain translation of the English one (a descriptive name, not
   an unFIX term): one dictionary line to change if the owner prefers another word.
3. **Annotations is the existing group (D3).** It already held exactly the Maintenance star, the
   lifecycle badge and the Steady Team; it only moves, and a scenario pins its content.
4. **The Import image button is a palette command (D4).** Third command of the Facilitation tools
   group, after the Cards button; same pictogram `ui-import-image`, label `toolbar.importImage`
   and handler as in the File group; tooltip on the right like the other palette buttons; never
   pressed, arms no tool. Test id `palette-import-image` (the File group id `import-image-button`
   is gone). Nothing is added to `HostAdapter`, the preload or the IPC: the chooser is still
   `HostAdapter.pickImages`.
5. **The File group has six commands and the one-row width drops (D5).** Measured in Chromium
   (throw-away spec, scanning the window width): File group 226 pixels (six 32-pixel buttons, 36
   pixels apart), Display group 347 pixels, gap 8, margins 12 each, so the bar fits on one row
   from 12 + 226 + 8 + 347 + 12 = 605 pixels (it was 641 with seven buttons). The scenario "Both
   groups stay visible in a narrow window" moves from 660 to 620 pixels; the wrap scenario stays at
   500. The Tab path loses one stop (Save, then eleven presses).
6. **Scenario names kept (D7).** Scenarios whose subject moved keep their name and get a new body
   (the former validator refused a MODIFIED requirement that drops one); the tests keep the name of their
   scenario.

## Consequences

- Page only: no document field, no core change, no file format change, no shell change.
- About ten spec files change an id or an order; the desktop specs press `palette-import-image`.
