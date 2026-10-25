# Proposal

## Why

A diagram holds parts that belong together: the bars of one value stream, a Forums pair, a Base with an annotation. Today the user must Shift-click every shape of such a part again before each move, and one missed click breaks the layout. Grouping should make a part behave as one thing — selected, moved, copied and deleted as a whole — while a click can still go inside it to reach a single shape, and ungrouping gives the shapes back. Nested groups let a part hold smaller parts.

## What Changes

- The document gains groups: an optional `group` on a shape (the id of its direct group) and a list of groups with an optional parent group. Both are written only when present, so a document without groups is written exactly as before and the format version stays 1. Group ids come from the seeded counter, like shape ids. A group is data in `board-model`; every rule is in `board-core`.
- A group is a **unit** of the selection: a click on any of its shapes selects the whole outermost group, a further click goes down one level, and a click at the last level selects the shape alone. Shift-click toggles the whole outermost group. A rectangle or a lasso that reaches a shape selects its whole outermost group, live, with the retreat rule. A selected group draws one dashed outline around the bounding box of its shapes, on top of the per-shape outlines, whether it is the outermost group or the inner group a click went down to, and it has no resize handles.
- **Group** (Cmd+G / Ctrl+G, and a button in the composition palette) makes one group of two or more selected units; existing groups become its children; the same shapes stay selected; one undo step. **Ungroup** (Cmd+Shift+G / Ctrl+Shift+G, and a palette button) frees the children of each selected group — the outermost group of a plain click or the inner group a click went down to — one level only, still selected; one undo step. A command with nothing to do does nothing and adds no step. Both commands appear in the desktop Edit menu, with their accelerators shown and not registered, in French and English.
- A group keeps at least two direct children: after a deletion, a cut, a partial copy or a paste, a group that falls below two is dissolved (its child takes the place of the group) and an empty group is removed, as part of the same undo step.
- Moving a group reuses the move of a multi-selection: every shape of the unit moves by the same offset, a Base in the group carries its members, a member is never moved twice, membership after the drop is unchanged, and the paint order is untouched by grouping.
- The composition palette shows for exactly one selected group, outermost or inner, with the Ungroup button only; with two or more units it shows the eight existing commands plus Group, and Ungroup when the selection holds a selected group. Alignment commands work on the bounding box of a unit and move all its shapes; the reference is the first selected unit; same width and same height skip groups, like they skip avatars.
- Copies carry the groups whose children are all inside the fragment, and a paste or a duplicate gives them new ids. Undo and redo restore groups. Save and open keep them, and a file whose group data is inconsistent opens with the faulty groups dissolved, without an error.
- `desktop-shell` gains the two menu entries; the Electron shell relays the two commands to the page like Undo and Redo.

## Capabilities

### New Capabilities

- `groups`: the data a group is made of; the unit of the selection (click, level descent, Shift-click, rectangle and lasso); a selected group, the outermost group or the inner group a click went down to, its dashed outline and the absence of resize handles; grouping and ungrouping, including the palette and the keyboard; the normalization that keeps a group at two children; and what moving a group does.

### Modified Capabilities

- `board-interaction`: a click, a Shift-click, a rectangle and a lasso select the whole outermost group of the shape they reach, and a click may go down one level inside a group.
- `selection-composition`: the palette also shows for exactly one selected group, outermost or inner (Ungroup only); Group and Ungroup join it for two or more units; a unit composes by the bounding box of its shapes; same width and same height skip groups; the reference is the first selected unit.
- `clipboard`: a copy, a cut, a duplicate and a paste carry groups (those whose children are all inside the fragment), give them new ids, and normalize the groups of the document.
- `document-file`: groups are written in `document.json` only when present, read back exactly, keep the format version at 1, and faulty group data opens with the faulty groups dissolved.
- `undo-redo`: grouping and ungrouping are one undo step each; a command that does nothing adds none; the normalization that follows a deletion or a paste belongs to the same step.
- `desktop-shell`: Group and Ungroup appear in the Edit menu with their accelerators shown and not registered, and do what the keyboard does.

## Impact

- Model (`crates/board-model`): `GroupId`, `Group`, `Shape.group`, `Document.groups` (optional and skipped when empty), `Fragment.groups`.
- Core (`crates/board-core`): a new `groups.rs` (the unit, the level of a click, the normalization, the plan of the two commands) and `editor_groups.rs` (the inputs, the selection rules, the outline box); the hit, click, brush, move, delete, copy, compose and open paths learn the unit; `Op::Groups` in the history; the selection of a group in `Delta`.
- Codec (`crates/board-file`): the clipboard text carries the groups of a fragment; nothing else changes.
- Page (`src/app`): the palette gains Group and Ungroup buttons, a session for one selected group, and the dashed outline in `scene.ts`; new French and English names; the gateway relays the two commands; `Cmd+G` is kept from the browser.
- Desktop shell (`electron/`): two command ids, their keys, their labels, two Edit menu entries, and the menu tests.
- Tests: a new `e2e/groups.spec.ts`, additions to `board-interaction`, `selection-composition`, `clipboard`, `document-file` and `undo-redo`, Rust unit tests for the group rules, Vitest for the dictionary, and the desktop menu specs.
