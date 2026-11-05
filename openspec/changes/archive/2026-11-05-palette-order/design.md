# Design

## Context

- Issue #127 (owner, 2026-11-04) fixes the order of the palette groups and moves the Insert image button into the palette. This design records the choices that the brief leaves open.
- Today (`src/app/paletteGroups.ts`): six groups, in the order `baseTurf`, `forum`, `crew`, `note`, `person`, `annotation`. The `annotation` group already draws the families `annotation` and `teaming` and holds exactly three tiles (`starMaintenance`, `lifecycleBadge`, `teamSteady`); the brief calls it "a new group", it is in fact an existing one that only moves. The `note` group draws the Post-it and the Text, and `Palette.tsx` adds the Legend and Cards buttons to it with two hard-coded tests on `group.key === 'note'`.
- Today (`src/app/topBar.ts`, `Toolbar.tsx`): the File group is built from the list `FILE_COMMANDS` (seven entries); the Import image entry (`import-image-button`, label `toolbar.importImage`, icon `ui-import-image`) maps to `onImportImage`, which `BoardPage.tsx` wires to `gateway.importImages()` (the chooser of the `HostAdapter`).
- The Legend button (`palette-legend`) and the Cards button (`palette-cards`) are the model of a command in the palette: an `IconButton` with class `tile`, no pressed state, `placement="right"`.
- Shell-dependent parts: only the host file chooser behind the button. It stays `HostAdapter.pickImages` (web: a file input; desktop: the native open dialog through the preload and the main process, `desktop-shell`). Nothing is added to the `HostAdapter`, the preload or the IPC; the button only changes where it is drawn. The desktop run checks that the native dialog is still shown (stubbed).
- Layering: `paletteGroups.ts`, `Palette.tsx` and `Toolbar.tsx` are page code that imports types from `src/core-pkg` only; nothing here touches the core, the model or the file codec.

## Goals / Non-Goals

**Goals:**
- The palette shows the six groups in the owner's order, and the Facilitation tools group holds the Post-it, the Text, the Legend, the Cards and the Insert image button, in that order.
- The Insert image button leaves the File group and keeps its look, its name and its action.
- A seventh group (Shapes, change `shapes-core`) joins the palette as one row of data.

**Non-Goals:**
- No change to any tile, shape, size, sub-palette or tooltip; no change to the drop and paste of images; no change to the core, the model, the file format or the shell.
- No new gesture, so no new undo behavior: the import stays one undo step (`undo-redo`), covered again from the new button.
- No keyboard shortcut for the button.

## Decisions

### D1. The groups are one ordered list of data, buttons included

`GROUPS` in `paletteGroups.ts` is reordered to: `baseTurf`, `crew`, `forum`, `person`, `annotation`, `facilitation`. A group gets a second list, `commands`, the ids of the buttons it holds after its tiles, in order: `facilitation` holds `['legend', 'cards', 'importImage']`, the others hold none. `paletteGroups()` returns each group with its `tiles` and its `commands`. `Palette.tsx` keeps a small table `COMMANDS` from a command id to its test id, label key, icon and handler, and renders `group.commands` after `group.tiles`, instead of the two `group.key === 'note'` tests. Adding the Shapes group of `shapes-core` is then one row of `GROUPS` (its families, its test id, its label key) and no change to `Palette.tsx`; a later command is one id in a group and one entry of the table.

Alternative considered: put the three buttons in `Palette.tsx` and leave `paletteGroups.ts` as is, with a test on the rendered palette only. Rejected: the order of the buttons would not be testable without a browser, and the brief asks for a unit test on `paletteGroups`.

### D2. The Notes group is renamed Facilitation tools

The group key `note` becomes `facilitation`, its test id `palette-group-note` becomes `palette-group-facilitation` and its label key `palette.family.note` becomes `palette.family.facilitation`: "Facilitation tools" in English, "Outils de facilitation" in French. The brief names the group "Facilitation tools" in English only; the French wording follows the plain translation of the English one (a descriptive name, not an unFIX term, so it is translated like the other words of the interface; the unFIX term "Facilitation Crew" is not involved). The families the group draws stay `note` (the family of the table is not renamed: it holds the Post-it and the Text and is not the view). The old key `palette.family.note` is removed from both dictionaries, with the unit test that pinned it changed with the same intention. The tests that read `palette-group-note` (`legend`, `unfix-cards`, `icon-toolbar`, `i18n`, `shape-definitions`) are edited to the new test id.

### D3. The Annotations group is the existing one

The brief describes Annotations as a new group holding the stars, the badges and the Teaming Options. The group exists (`investment-stars` D6, `teaming-options` D6) and already holds the Maintenance star tile, the lifecycle badge tile and the Steady Team tile; the three other stars, the nine other badge numbers and the three other Teaming Options are reached from the toolbar of the selected shape and have no tile (unchanged). So this change only moves the group, and a scenario pins its content ("The Annotations group holds exactly the stars, the badges and the Teaming Options"). If the owner meant more tiles in the group, that is another change.

### D4. The Import image button is a palette command with a test id of its own

It is the third command of the Facilitation tools group, after the Cards button (the brief's order: Post-it, Text, Legend, Cards, Insert image). It reuses the pictogram `ui-import-image`, the label key `toolbar.importImage` ("Import image" / "Importer une image") and the handler `onImportImage`, so the accessible name, the tooltip and the action are the ones of the File group button. The palette tooltip is placed on the right (`placement="right"`) like the other palette buttons, instead of below. It is not pressed and arms no tool. Its test id becomes `palette-import-image`, in line with `palette-legend` and `palette-cards`, and the File group test id `import-image-button` is gone. The helpers and tests that press it (`e2e/helpers/images.ts`, `e2e/image-import.spec.ts`, `e2e/image-import-more.spec.ts`, `e2e/icon-toolbar.spec.ts`, `e2e/export.spec.ts`, `e2e-desktop/image-import.spec.ts`, `e2e-desktop/export.spec.ts`) change to the new id: the intention of each is unchanged. A press on the palette already closes an open text edit, as for the Legend and Cards buttons; the spec adds a scenario for the button.

The pointer path of the button (a press on the palette) and its keyboard path (Tab from the previous palette item, Enter or Space) are the same as the other two buttons.

### D5. The File group has six commands and the one-row width moves from 660 to 620

`FILE_COMMANDS` loses its `import-image-button` entry; `Toolbar.tsx` loses the matching handler and prop (`onImportImage` goes to `Palette`). Export follows Properties.

Measured on the current page with Chromium (a script on a throw-away dev server on another port, stopped after use): the File group is 262 pixels wide (seven 32-pixel buttons, 36 pixels apart), the Display group 347 pixels, the gap between the two groups 8 pixels and the side margins 12 pixels each. The bar needs 12 + 262 + 8 + 347 + 12 = 641 pixels on one row: at 640 it wraps and at 660 it stays on one row, as measured. Without the Import image button the File group is 226 pixels wide and the bar needs 605 pixels. The scenario "Both groups stay visible in a narrow window" moves from a window of 660 to a window of 620 pixels (15 pixels of slack, like the 19 it had); "The Display group wraps under the File group" stays at 500 pixels, which is below 605. Apply measures again after the change and writes the measured numbers in the comment of the test, as the previous changes did.

### D6. The Tab path loses one stop

The File group has one stop less, so the scenario "The keyboard path crosses both groups" goes from Save + 1 + 11 Tab presses to Save + 1 + 10: Save As, Properties, Export, the language control and the seven switches. The Import image button is reached later, in the palette, after the Cards button.

### D7. Scenario names kept

`openspec validate` refuses a MODIFIED requirement that drops a scenario of the current spec, so the scenarios whose subject moved keep their name and get the new body: "The Import image button comes just after Properties" (now: it is not in the File group), "The Export button comes just after Import image" (now: Export follows Properties), "The Annotations group closes the palette" (now: the group follows Avatars and precedes Facilitation tools), "The palette shows the five groups in order" (six groups, as it already said) and "The family of the free text is named Notes" (now Facilitation tools). A test keeps the name of its scenario; the name is a label and the body is what it checks. The owner may rename them when the change is archived.

## Risks / Trade-offs

- [Risk] Many existing e2e tests press `import-image-button` or read `palette-group-note`, so the change touches about ten spec files. Mitigation: each is a mechanical edit of an id with the same intention, listed in the tasks; the helper `e2e/helpers/images.ts` holds the id for most of them.
- [Risk] The desktop run presses the button through the native dialog stub. Mitigation: the apply step runs `test:desktop`, and the new scenario "Desktop: The button opens the native dialog" pins it.
- [Trade-off] The French group name is a translation chosen here (D2); it is one dictionary line to change if the owner prefers another word.

## Open Questions

None that change what is built. The two judgment calls (French name of the group, test id `palette-import-image`) are D2 and D4.
