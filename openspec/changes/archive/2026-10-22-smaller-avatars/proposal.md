# Proposal

## Why

An avatar is still too big for the diagrams the editor is meant for: a Base of 416 by 400 units can hold only about ten 40-unit avatars before the Crew bars are crowded, and the name under the disc (12 units) is as large as the label of a Crew. The owner asked for avatars half as big and for a smaller name (issue #32), which is a change of two values in the table of definitions, not a new feature.

## What Changes

- A new avatar is created at **20 by 20** document units instead of 40 by 40: the `avatar` row of the table of definitions gets a new default size.
- The name under the disc is drawn at **font size 8** instead of 12: both `min_font` and `max_font` of the text part of the avatar become 8.
- Avatars already written in a file **keep the size stored in the file**: no migration, no change of the `.ttufx` format. Their name is drawn at 8, because the font belongs to the kind and is not written in the document.
- The Lead double ring and the name placement are checked at 20 units: the ring values are adjusted so that the inner ring stays clear of the 70 % face, the rule `ring_inset < width / 2` holds, and the name keeps its gap (4) and its field (96 wide) under the disc.
- No new gesture and no new undo step: the existing avatar undo tests keep covering creation, face, role, name and deletion.
- The tests that assume a created avatar of 40 by 40 or a name of 12 units move to 20 and 8; the parity fixture `avatars` is recorded again (it contains a created avatar), the other fixtures are left untouched.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `avatars`: a created avatar is 20 by 20, an avatar read from a file keeps the size in the file, and the name under the disc is drawn at font size 8.

## Impact

- `crates/board-model/src/definitions.rs`: the `avatar` row (`default_size`, `text.min_font`, `text.max_font`, and the ring values of `AvatarSpec` if the check at 20 asks for it), plus the unit tests of the table.
- `crates/board-core/tests/avatars.rs`: creation and size tests of a created avatar move from 40 to 20; the seeded named-avatar tests keep a 40 stored avatar, which now covers the "size read from a file" rule.
- `e2e/avatars.spec.ts`: creation, edge drag and "nothing changes the size" move to 20; the measured height of a name moves from 15.6 to 10.4; the seeded fixtures keep 40 and gain the stored-size and stored-name scenarios.
- `e2e/helpers/fixtures.ts`: the seeded avatar stays 40 by 40 on purpose, as an avatar written by an older version (documented in the helper).
- `crates/board-core/tests/fixtures/avatars.json`: recorded again, because the recorded session creates an avatar at 20.
- `docs/decisions/0015-avatars.md`: the values chosen by the editor (size, ring, name font) are updated with the date of the owner's decision.
- No change to `crates/board-core` behavior, `crates/board-wasm`, `src/`, the i18n dictionaries or the file format.
