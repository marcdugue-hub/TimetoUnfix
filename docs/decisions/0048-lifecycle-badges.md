# 0048 — The lifecycle badges

- **Date**: 2026-10-28
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `lifecycle-badges` (issue #83), after `investment-stars`
- **Builds on** 0028 (the role read by every rule), 0032 (the palette groups), 0047 (the Investment
  Horizon stars: same family, same flags, same toolbar pattern)

## Context

The unFIX diagram annotates a value stream with a numbered dark disc and a small icon that say at
which lifecycle stage it is (`unfix/07-annotations-du-schema.md` section 2; rules A3 to A5 of
`unfix/02-lire-le-schema.md`). The owner wants one badge, a tile in the Annotations group, an
automatic number and a toolbar that changes the number, with no limit to ten.

## Decisions

1. **One kind, one number.** `lifecycleBadge` is one row of the table (`Family::Annotation`,
   layer 80, 28 by 28, contained, contains nothing, hit on its box, `keep_square`, 16 by 16
   minimum, `footprint: false`, no text, no shadow, no rotation, in the palette) with a new flag
   `numbered`. `Shape` gains the optional `number` (`u32`), written only when set. Ten kinds
   `lifecycleStage1..10` were rejected: they cannot say "above 10" and a renumbering would be a
   change of kind.
2. **The next number is computed, not stored.** At creation the core gives a `numbered` kind
   `max(number of that kind) + 1` (1 when none, an absent number counts as 1). Deleting, undoing
   and opening give the right next number with no extra state. Paste and duplicate clone the shape,
   number included, and never call that code.
3. **The number is changed in place.** `Input::SetBadgeNumber { id, number }` calls
   `Editor::set_badge_number`: one `Modify`, none for the same number, a refusal for 0, for a kind
   that is not `numbered`, and during a gesture. The star type command (`change_kind`) refuses a
   `numbered` kind on both sides, so the two toolbars never cross.
4. **The stage table is data of the model** (`board-model/src/stages.rs`, `STAGES`, `stage(n)`),
   carried in `Definitions.stages`, so the colours and the icons are written once.
   Colours observed on the kit (A4): 1 `#610348`, 2 `#580361`, 3 `#100361`, 4 `#033d61`,
   7 `#0e6103`, 8 `#566103`. **Editor choices** (not in `unfix/`): 5 `#036153`, 6 `#036118`,
   9 `#613403`, 10 `#610303`, dark colours of the same family (every channel at `0x61` or lower, one
   at the maximum) that follow the hue sweep of the cards; above 10 a neutral `#333333`, no icon.
5. **The drawing** (`badge.ts`, `figure.ts`): a disc of 0.8 of the box, the number in white bold at
   0.5 of the diameter (one or two digits), 0.4 (three), 0.3 (four or more) and never wider than the
   disc; a white round icon of 0.36 of the box whose centre is on the edge of the disc at the bottom
   left, holding the dark pictogram of the stage. The proportions and the side of the icon are
   drawing choices where `unfix/` is silent (the kit shows the icon on both sides). The group of
   the shape carries `data-number`, `aria-label` and a `<title>` (the tooltip); each part a
   `data-part` (`badge-disc`, `badge-number`, `badge-icon` with `data-icon`).
6. **The pictograms** `assets/pictos/badge-*.svg`: nine from Lucide 0.517.0 (ISC: lightbulb, search,
   video, flask-conical, scale, trending-up, banknote, globe, activity) and an original checkered
   flag (MIT: Lucide and Tabler hold none), recorded in the pictogram README, plus the minus and
   plus of the toolbar.
7. **The toolbar** (`BadgeToolbar.tsx`) follows the star toolbar (above, 12 pixels from the edge,
   kept inside the board): minus, a numeric field and plus. The field keeps a draft, takes figures
   only (four at most, a limit of the field and not of the model), commits on Enter and on blur (a
   capture `pointerdown` outside the toolbar commits first, as the toolbar may be gone before the
   blur), refuses empty and 0 by showing the number again, and Escape drops the draft; Enter and
   Escape give the focus back to the board. The keys of the field (`data-badge-field`) are ignored
   by the window handler of the gateway, so Delete and Backspace edit the field.
8. **Names.** "Lifecycle badge" / "Badge de cycle de vie"; the stage names are the English card
   titles and, in French, those of the French library (`unfix/11`), the only French source in the
   repository (the lifecycle cards are not in `unfix/cartes/`). The tooltip is
   "Lifecycle stage N: <name>" / "Étape du cycle de vie N : <nom>" and "Stage N" / "Étape N" above
   10. The tile shows the badge of the stage 1 with the same figure as the board.
9. **The file.** One optional field `number`, written for a badge only; the format version stays 1.
   A missing number reads as 1; a number that is not an integer of 1 or more is ignored by the
   model's reader, and a number on a kind that is not `numbered` is dropped by the codec, on open
   and on paste. A file is never refused for it.

## Consequences

- Several badges may carry the same number (paste, a typed number): nothing renumbers.
- Existing tests that count the kinds (36 to 37), the palette tiles (26 to 27), the two tiles of the
  Annotations group and the non-peers (19 to 20) changed with the same intention.
- The rank 90 stays reserved: the badges share the rank 80 with the avatars and the stars.
