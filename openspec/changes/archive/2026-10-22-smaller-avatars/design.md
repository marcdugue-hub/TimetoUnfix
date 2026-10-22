# Design

## Context

An avatar is one row of the table of definitions (`crates/board-model/src/definitions.rs`, the row `avatar`, change `avatar-smileys` and decision 0015). The row holds its default size, its text part (font, one-line layout under the disc) and its `AvatarSpec` (disc fills, Lead ring, share of the disc taken by the face). Creation copies `default_size`; no rule writes the size of a shape afterwards, because the row has no `resize` part. The scene draws the disc, the ring and the face from the definition (`src/app/board/figure.ts`) and the name from the text part (`src/app/board/scene.ts`, `src/app/text/`), so a change of a value in the table reaches the drawing with no page code. The name is measured by the page and its box reported to the core as `TextExtent` (decision 0015, D10); its line height is `font × line_height` (1.3).

The owner decided (issue #32, 2026-10-22): a created avatar is 20 by 20, its name is font 8, and an avatar read from a file keeps the size in the file. The size, the ring and the face share are editor values, not unFIX rules: `unfix/02-lire-le-schema.md` establishes no absolute size ("Not established") and only says that a person is a round avatar on a disc, a lead a grey disc with a double ring (`P1`, `P2` in `unfix/02-lire-le-schema.md`; `H2` in `unfix/17-regles-implicites.md`). `unfix/15-kit-visuel-et-exemples.md` fixes the proportions of the kit, not absolute sizes.

Constraints: `board-model` is data only; no rule in `board-core` names the avatar; the page imports types only from `src/core-pkg`; the file format does not change; no new gesture, so no new undo rule.

Shell-dependent parts: none. The change touches values of the table and tests; no `HostAdapter` function, no native menu, dialog or file path is involved.

## Goals / Non-Goals

**Goals:**
- One avatar created by the user is 20 by 20 and its name is drawn at 8, through the table only.
- A stored avatar keeps its written size and takes the new font, with no migration and no format change.
- The Lead ring and the name stay readable at 20 units.
- Every test that asserted the old values is moved, not weakened; the stored-size exception is covered by new scenarios.

**Non-Goals:**
- No resize of avatars (the row keeps no `resize` part).
- No migration of existing files, no new field in `document.json`, no bump of the file format.
- No change to the face share (70 %), the disc fills, the palette tile, the toolbar, the grid, the name field width or the gap.

## Decisions

### D1: The new size is the default size of the `avatar` row

`default_size` goes from `40 by 40` to `20 by 20`. Creation already reads `default_size` (`board-core`, placement of a created shape), so no behavior code changes; the disc, the face (70 % of 20 = 14) and the hit test follow the shape box. The size stays fixed for good: the row still has no `resize` part, so no handle and no resize gesture exist.

Why not a factor applied at creation (for example "half the default")? The definition is the one place a kind declares its size; a factor would hide the value and make the table lie.

### D2: The name is set to font 8, with the same field and gap

`text.min_font` and `text.max_font` go from 12 to 8. The name remains plain, one line, black, centered, under the disc, with `gap: 4` and `width: 96` unchanged:

- The field stays 96 wide and the hit area is the real box of the letters, cut at the field (decision 0015, D4/D10), so a smaller font only makes short names narrower to click, never wider.
- The gap of 4 under a 20-unit disc is 20 % of the diameter (it was 10 % under the 40-unit disc): it separates the name from the disc a little more, which stays readable, and it is the value already tested; reducing it is not needed. Keeping it also keeps the geometry of the existing name tests (30 units beside a short name, a name cut at 96).
- The drawn line is `8 × 1.3 = 10.4` units high instead of 15.6; the page measures and reports it, so the core needs no new constant.

### D3: A stored avatar keeps its size, and the font is not in the file

The size of a shape is written in `document.json` and read back as is; nothing re-applies `default_size` to a shape that exists. The font belongs to the kind's text part and is never written in the document (decision 0013), so every avatar, old or new, draws its name at 8. No migration task, no optional field, no codec change: a file with a 40 by 40 avatar opens, saves and opens again at 40 by 40, and a newly created avatar is written at 20 by 20.

Alternative considered: **migrate stored avatars to 20** when a file is opened. Rejected by the owner: it changes a document without a user gesture, cannot be undone, and would silently alter files the user made on purpose (a larger avatar may have been placed to fit a layout).

### D4: The Lead ring is adjusted for a 20-unit disc

With the current values (`ring_width` 1.5, `ring_inset` 3), a 20-unit disc (radius 10) puts the inner ring at radius 7, exactly on the edge of the 70 % face (radius 7): the ring would cut the face and the two rings would be a third of the radius apart, twice the visual gap of the 40-unit disc. The values become:

- `ring_width`: 1.5 → **1.0**
- `ring_inset`: 3.0 → **2.0**

At radius 10 the outer ring is centered at 9.5 (it spans 9 to 10), the inner at 8 (it spans 7.5 to 8.5), so there is a 0.5 gap between the rings and a 0.5 gap between the inner ring and the face. The rule `ring_inset < width / 2` (2.0 < 10) holds, and both rings stay black on the grey disc (`#d8d8d8`, `P2`). These are editor values, like the old ones (decision 0015). Checked in Chromium at apply (2026-10-22) against `unfix/images/kit/kit-avatars-p1.png`: at 20 units the two rings stay clear of the 70 % face and the values are kept as they are. `ring_color`, the disc fills and `face_share` (0.7) do not change.

### D5: What moves in the tests, and what stays on purpose

- **Table unit tests** (`crates/board-model/src/definitions.rs`): default size 40 → 20, font (12, 12) → (8, 8), and the ring assertions on the new values; the test names that say 40 or 12 are renamed with the value (no test is removed).
- **Core tests** (`crates/board-core/tests/avatars.rs`): the created avatar is 20 by 20 in the creation and "size never changes" tests. The seeded named avatar stays 40 by 40: it is now the stored-size case, and its geometry is unchanged because the core receives the box of the name as data and never lays it out.
- **E2E tests** (`e2e/avatars.spec.ts`): the scenarios that create an avatar through the tile move to 20 (creation, edge drag, nothing changes the size). The measured name height moves from 15.6 to 10.4 in the two `TextExtent` tests. The seeded avatars stay 40 by 40 and keep their geometry (outline, drag from the name, move with the name).
- **Seeded fixture** (`e2e/helpers/fixtures.ts`): `avatar()` keeps 40 by 40 on purpose, documented as "an avatar written before the change". This keeps every existing geometric test meaningful and exercises the stored-size rule on each run. The new scenarios for the stored size and the stored name font use it directly.
- **New e2e scenarios** (from the spec delta): "An avatar read from a file keeps its size" (select, drag the edge, change face/role/name, undo, redo, save, open, still 40) and "A name read from a file is drawn at 8" (open a file holding a 40 by 40 avatar named "Alice", `fontSizeOf` is 8, size still 40). The second fails before the change; the first is a non-regression guard for the stored size and is expected to pass already, which the tasks record instead of forcing a failure.
- **Parity fixture**: only `avatars.json` contains a created avatar, so only it is recorded again (its log carries the 20 by 20 creation and the new measured height). The other six fixtures contain no avatar and must not change (`git status`).

### D6: No undo, no i18n, no file work

No new input, no new history entry, no new user gesture: the existing avatar undo tests (creation, face, role, name, delete) must stay green and already cover the change. No user-visible text is added, so the dictionaries do not change. No file codec change: the size is an existing field and the font is not stored.

## Risks / Trade-offs

- **A name at 8 units is small at zoom 1** → it is the owner's decision; the zoom is the user's answer, and the hit box is measured on the drawn letters, not on a fixed field.
- **Stored 40-unit avatars get a smaller name than when they were made** → unavoidable without writing the font in the file, which would make the look depend on the file and not on the kind; the owner chose the kind-level font. The new "A name read from a file is drawn at 8" scenario records it.
- **The ring values are a look, not a rule** → checked against the kit image at apply; if the 1.0 / 2.0 pair looks too thin or too tight at 20, only the two values change, the rule `ring_inset < width / 2` stays.
- **A click beside a short name** → the field is unchanged (96) but the letters are narrower; the existing scenario (30 units beside) still passes because 30 > half of the letters of "Al"; no test is weakened.
- **Parity fixture** → recording it again changes a committed fixture; only this one is regenerated and the commit message explains why (the created size and the measured name height changed).
