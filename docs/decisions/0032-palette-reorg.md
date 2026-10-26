# 0032 — The reorganized palette, the four Turf types and the four avatar kinds

- **Date**: 2026-10-26
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `palette-reorg` (issue #69, fourth change of the UI batch 2026-10-26)
- **Supersedes nothing**; it builds on 0014 (kinds as rows), 0023 (the Base toolbar changes
  the type in place) and 0015 (avatars).

## Context

The palette still offered a tile for each of the four Base types, although the Base toolbar has
changed a Base's type in place since 0023: three of those tiles duplicated a command one click
away on the shape. The Turf had four official types (`unfix/05-base-turf-gouvernance.md`, "Les 4
types de Turf", cards 209 to 212) and one undifferentiated grey band. And the single avatar tile
always created the same Member, although the role and the face are what an avatar is read for.

## Decisions

1. **Two properties of a definition.** `ShapeDef` gains `in_palette` (the palette draws a tile)
   and `legacy` (the kind exists only so that a file written before it still opens: no tile, no
   button). They answer two different questions, and the three combinations are all real: a Base
   type is `false, false` (reached from its toolbar), the Team of Teams Turf `true, false`, the
   old `turf` `false, true`. The table stays in layer order; the palette grouping is a view of the
   page, not a second classification in the model.
2. **Five palette groups, owned by the page**: Base and Turf (one Base tile then one Turf tile),
   Forums, Crews, Notes (Post-it, Text), Avatars (four), then the laser pointer tile in its own
   group. `paletteGroups(definitions)` is a pure function in `src/app/paletteGroups.ts`, so a
   Vitest test checks the composition without a browser; the palette filters
   `in_palette && !legacy` and the 25 shape tiles stay 25.
3. **One Base tile, the Strongly Aligned type**. The three other Base kinds stay rows of the
   table, reached from the Base toolbar (0023, unchanged), so every file opens unchanged.
4. **Four Turf rows** — Team of Teams, House, Product Area, Business Unit — after the old `turf`
   row, one pictogram each (`assets/pictos/turf-*.svg`, sources in its README: two original
   drawings, two Lucide icons), same grey band, same size 393 by 112, same role and minimum. Only
   the Team of Teams is in the palette; the type is read from the pictogram, never the label.
5. **The old `turf` stays a legacy row**, drawn with its fence, so a file written before this
   change still opens; opening it converts nothing and it is written back as it is until a type is
   chosen. The file format, its version 1 and its fields are untouched.
6. **The Turf type toggle is the Base type toggle, generalized**: `editor_base.rs` gains one
   private `change_shape_of_family(family, change)` helper and one `change_kind(family,
   legacy_forbidden, wanted)`; `set_base_kind` and the new `set_turf_kind` are the same rule with
   two parameters. The change is in place (id, position, size, text, style, parent, descendants
   and paint place) and is one history entry; the equality test before the record is what makes a
   press on the current type add no step; a legacy target is refused.
7. **The Turf toolbar is the shape toolbar with a type block at its head.** `ShapeToolbar` draws
   four type buttons (`turf-kind-<key>`, `aria-pressed`, a 22-pixel mini band with the pictogram)
   when the selected shape's definition is of the Turf family, then a divider, then the icon
   colour, divider, font, text colour and the optional reset button — the order of
   `shape-toolbar`. It reads the family from the table and needs no session field, no second
   placement rule and no new component; the keyboard comes from the native buttons.
8. **Four avatar rows, one creation rule, one new field.** `AvatarSpec` gains `default_lead`; the
   four kinds share every value and differ by `default_face` and `default_lead` (grinning face,
   slightly smiling face, smiling face for the three Members; smiling face with smiling eyes for
   the Lead, on the grey disc with the double ring). Creation writes `lead: spec.default_lead`.
   The first kind keeps the key `avatar`, so an old file opens as the first Member.
9. **Pressing a pressed tile disarms in the core.** `Editor::set_tool` sets the tool to `None`
   when the wanted kind equals the armed one: the same state change as Escape, no history entry,
   and the page re-renders from the relayed tool. The laser tile keeps its own toggle.
10. **The names live in the dictionaries**: `palette.family.baseTurf` ("Base and Turf" / "Base et
    Turf"), the four Turf kinds ("Team of Teams Turf" / "Turf Team of Teams" ...), the three new
    avatar kinds; `palette.family.base` and `palette.family.turf` are removed because no component
    reads them after the groups moved to the page.

## Consequences

- Adding a kind is still a row plus, when it should be offered, `in_palette: true`; no rule reads
  a key. A kind kept only for old files is a row with `legacy: true` and nothing else.
- The 25 tiles hide seven kinds; the gesture for a House Turf is the tile plus one press on its
  toolbar, the same gesture as for a Base type, and the type is discovered where it is used.
- The e2e helpers `makeBase` and `makeTurf` name the gesture in the tests, and the e2e hook gained
  `definitions()` so that a browser test can see the seven hidden kinds. A test that needs a
  hidden kind for a drawing only seeds the document.
- Nothing goes through the `HostAdapter`, the preload, the IPC handlers or the Electron windows,
  and no document setting is added: the web and desktop builds share every part of this change.
