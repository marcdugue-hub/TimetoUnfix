# Design

## Context

See proposal.md for the motivation and the owner's decisions (issue #193, brief of 2026-11-22). The state this change builds on:

- **Colors of a shape** are optional strings of `Shape` in `crates/board-model`: `fill` (Base, Post-it, free shape), `iconFill` (disc), `textColor`, `stroke` (free shape and connector). The model holds strings and no color rule; the page draws them. `iconFill` has a field deserializer that reads `#ffffff` as the default (none).
- **Setters the pickers drive** are inputs of `board-core` (`input.rs`): `SetIconFill { fill }`, `SetTextColor { color }`, `SetShapeStyle { change: StyleChange::Stroke | Fill, preview }`, `SetConnectorStyle { change: ConnectorStyleChange::Stroke }`, and `SetFill { fill }` (Base fill, Post-it color, which no document color picker drives). Each is one history entry, nothing for an unchanged value.
- **The picker** is one component, `src/app/ColorPalette.tsx`: the fifteen swatches, the optional Automatic row, the optional light block. It is used by `ShapeToolbar`, `BaseToolbar`, `PostItToolbar` (text color only), `AvatarToolbar`, `ShapeStyleToolbar`, `ConnectorStyleToolbar` and `text/TextToolbar`. The Post-it colors (`PostItColorPalette`) and the Base fills (`FillPalette`) are separate components.
- **The Properties dialog** (`src/app/properties/PropertiesDialog.tsx`) writes title, author, description through `SetDocumentProperties`, language and frame ratio through their inputs: none of them is a history step (spec `undo-redo`, "Selection, camera and settings are not undo steps").
- **History** (`crates/board-core/src/history.rs`): one linear history; each entry is stamped with the current page when it edits shapes, `Op::Modify` acts on `doc.shapes`, which hold the content of the **current** page only; the other pages are parked in `doc.pages`. Document-level lists (`Op::Groups`, `Op::Slides`) exist; an entry of `Op::Slides` alone belongs to no page.
- **Clipboard** (`crates/board-file/src/clipboard.rs`) serializes `Shape` with serde, so a new optional field of `Shape` travels in a copy without code; the paste is decided in `board-core/src/editor_copy.rs`.
- The format version is **2** since `pages-model` (the brief says 1; the rule that matters is unchanged: an optional field does not change the version, spec `document-file`, "Content of the file").

## Goals / Non-Goals

**Goals:**
- Six slots per document, a reference per color field of a shape, the rewrite of the referencing fields on every page in one undo step, all in the Rust core, so that a session replays natively.
- One change to the shared picker, so that every picker built on it gets the row at once and the Post-it colors and the Base fills stay out by construction.
- Files read by an older version unchanged in their colors.

**Non-Goals:**
- No change to the shared palette, to the unFIX norm colors (`unfix/02-lire-le-schema.md`, palette and V2) or to their pickers; no contrast or distance check on a document color (the user is free, no warning).
- No document color for the Base fill, the Post-it color, the page background (a later change, `page-background`, reuses the reference), the agent commands (later).
- No derived light tone: one value per slot, offered to strokes and fills alike.
- No reorder of the slots, no import or export of a theme.

## Decisions

### D1. The model: a list of filled slots and one reference per field

`board-model` gains `DocumentColor { slot: u8, hex: String, name: Option<String> }` and `Document.document_colors: Vec<DocumentColor>` (serde `documentColors`, skipped when empty, lenient deserializer that drops bad, out-of-range and repeated entries and lowers the hex), and `ColorRefs { text_color, icon_fill, stroke, fill: Option<u8> }` with `Shape.color_refs: Option<ColorRefs>` (serde `colorRefs`, skipped when none, lenient: a member that is not 1 to 6 is ignored, unknown members ignored).

- *Why a list of filled slots and not six entries with nulls*: a document with no color writes nothing, and the slot number is explicit, so an empty slot 2 between 1 and 3 needs no placeholder.
- *Why one reference per field and not one per shape*: a Post-it may reference slot 1 for its text and nothing for its fill; a rectangle may reference two different slots for its stroke and its fill. The member names are the names of the color fields, so a reader sees which field a number belongs to.
- *Alternative rejected*: storing only the slot (no hex) in the field. The owner decided that the hex stays the truth for drawing, exports and older readers.

The model stays data only: the matching and the rewrite live in `board-core` (layering tests unchanged).

### D2. The setters carry an optional slot; the core reads the hex from the slot

`SetIconFill`, `SetTextColor` gain `#[serde(default)] slot: Option<u8>`; `SetShapeStyle` and `SetConnectorStyle` gain the same field, read only for a `Stroke` or `Fill` change. With a slot, the core takes the hex **from the slot of the document** (the color argument is ignored) and records the field and the reference; an empty or out-of-range slot changes nothing and adds no step. Without a slot, every setter, `SetFill` included, sets the field as today and **removes the reference of that field**. A slot already referenced by every target changes nothing (no step); the same hex without the reference adds the reference (one step). A field set from a slot is never removed for being the default (Black stroke, White fill or disc), so that the reference has a field to follow.

- *Why the hex from the slot*: one source of truth, no race between the page's view of the slots and the core; the log replays the same.
- *Replay*: the new members default to none, so the recorded parity fixtures replay unchanged and are not regenerated.

### D3. One input applies the slots; the history gets a page-addressed shape op

A new input `SetDocumentColors { colors: Vec<DocumentColor>, t }` normalizes the list (valid hex, slots 1 to 6, one per slot, lower case; invalid entries are dropped, the page never sends them), compares it with the document and, when it differs, records **one** entry:

- `Op::DocumentColors { before, after }`, a document-level op like `Op::Slides`;
- one `Op::PageShape { page: PageId, before: Shape, after: Shape }` per shape whose field or reference changed, on **every** page, the current one included. The editor applies it to the page it names, whether that page is current (`doc.shapes`) or parked (`doc.pages`), because `Op::Modify` only reaches the current page and the user may have switched page before undoing.

`History::record` stamps an entry that holds an `Op::DocumentColors` with **no page**, so that its undo and redo switch no page (spec `undo-redo`). Rewrite rule: for each slot whose hex changed, every field referencing it takes the new hex; for each slot that became empty, every reference to it is removed and the field kept. A rename alone changes the slots only (still one step: the name is part of the document colors).

- *Alternative rejected*: making the Apply switch to each page and record several entries — several steps, against the brief.
- *Alternative rejected*: deriving the colors at draw time from the reference — the hex would no longer be the truth for exports and older readers.

### D4. The dialog: colors are the one undoable part of Apply

The brief says the colors are written on Apply "as one undoable step (the dialog's current rule)". The current rule of the dialog is that Apply is **not** an undo step; the brief's own test scenarios require that changing slot 2 is one undo step that undo reverts with the elements. Simplest reading kept: the document colors are one undo step; title, author, description, language and frame ratio keep their non-step rule and are not part of it (an undo after an Apply that changed both reverts the colors only). Flagged as a doubt for the owner.

The page sends `SetDocumentColors` only when the six slots of the dialog differ from those it opened with (the core also records nothing for an unchanged list). The section is the last of the dialog, after Presentation.

### D5. Invalid hex: refused on the field, never written, the dialog still closes on Apply

A hex field is validated when it loses the focus (and again on Apply): `^#[0-9a-fA-F]{6}$` after trimming, or empty. An invalid field gets `aria-invalid="true"` and a message linked by `aria-describedby`; the swatch keeps the last valid color. Apply writes the rest of the dialog and keeps, for an invalid slot, the value it had at opening.

- *Why not block Apply*: the dialog's existing requirement says it closes on Apply, Cancel and Escape "and by nothing else"; blocking would modify that requirement and every flow that relies on it. The message is shown as soon as the user leaves the field, before Apply. An empty hex field is an empty slot (its name is dropped), the same as the clear button.

### D6. The color chooser is a native `<input type="color">`

Each slot swatch is an `<input type="color">` styled as a swatch. Chromium (web build and Electron, decision 0017) opens the system chooser itself: **nothing goes through the HostAdapter**, no IPC, no preload change. Its `input` event writes the hex field in lower case. The e2e tests set the value with Playwright's `fill()` on that input, which fires the same events the chooser fires (the OS chooser itself cannot be driven); this is the gesture the scenario "The color chooser fills the hex field" stands for.

### D7. The picker: one optional row in `ColorPalette`

`ColorPalette` gains `documentColors?: readonly { slot, hex, name? }[]` (the filled slots, in order), `markedSlot?: number | null` and `onChooseSlot?: (slot) => void`. The row is rendered after the grid (and after the light block) only when the list is not empty, with the existing divider, the same five-column grid, `role="group"` and the accessible name of the key `color.documentColors`, no visible caption (the palettes draw no word, as for the light block). A swatch is `doc-color-<slot>`, named and described by the slot name or its hex. Marking: with `markedSlot` set, only that document swatch is pressed and no palette swatch nor Automatic is; a palette swatch is pressed only when the field holds no reference. The toolbars pass the slots from the gateway and the reference from the style session (for a multi-selection, the common slot or `null`). `PostItColorPalette` and `FillPalette` are untouched, so the Post-it colors and the Base fills never show the row.

English labels use the American spelling of the dictionary ("Document colors", like "Text color"); the brief's "Document colours" is the same row.

### D8. Paste keeps a reference only against the target slots

In `paste_fragment` (and for the duplicate and the Alt drag, which share the insertion path), each reference of a pasted shape is kept only when the target document's slot of that number holds the hex of the field (case-insensitive), else removed. The clipboard text holds the references (serde) and never the slots (spec `clipboard`, "Copying and cutting shapes": no settings).

### D9. Open normalizes once, in memory

At open, the core drops every reference whose slot is empty, whose field is empty, or whose field hex differs from the slot hex, with no step and without marking the document modified, as it already does for dangling connector attachments. The white disc rule moves from the `iconFill` field deserializer to this pass: an unreferenced `#ffffff` disc reads as none (as today), a referenced one is kept, so a document color equal to white survives a save. The same normalization runs on a pasted fragment.

### D10. Decision record

The apply step writes `docs/decisions/NNNN-document-colors.md` (the next free number; 0084 at the start of the batch) and its row in `docs/decisions/README.md`.

### D11. Choices made during apply

- **The codec writes the slots itself.** `board-file` writes `document.json` from its own
  `FileDocument` (format version 2), not from `Document`: task 2.2 adds `documentColors` there,
  before the stack marker. The references travel with the shapes of the pages through serde.
- **The white disc rule stays in the field reader (D9 adjusted).** Moving it out of the `iconFill`
  deserializer would change the model test "a white icon fill reads as the default". The reader
  keeps reading a stored white as none, and the core's settle pass (open and paste) gives a disc
  that references a white slot its `#ffffff` back before it matches the references. A referenced
  white disc is kept as written; an unreferenced one reads as the default, as before.
- **No common slot is `undefined`, not `null`.** `commonSlot` (`style-session.ts`) gives the slot
  every selected shape references, or `undefined`; the existing `toEqual` tests of the connector
  style values read an `undefined` member as absent, a `null` would change them.
- **`SetFill` drops the reference of the fill with a test of its own** (task 3.6 planned none).
- **The gateway reads the slots on every publish** through `Board.document_colors` (a small
  struct of `board-wasm`), keeping the same array while they do not change, so that Apply, undo,
  redo and open reach the pickers with no extra relay.

## Risks / Trade-offs

- [Every color setter of the core changes] → a Rust test per setter for "another choice drops the reference" and "slot from the document"; the existing setter tests stay as they are and must keep passing; the coordinator red-checks every test commit.
- [A page-addressed op is new to the history] → native tests of undo and redo across a page switch (`pages_undo_across.rs` style), and an e2e scenario that undoes from another page.
- [Moving the white disc rule out of the deserializer] → the existing `document-file` scenarios on `#ffffff` (A white read from a file is the default) are the regression guard and must stay green; the pass also runs on paste.
- [Parity fixtures] → new input members default to none and new document members are skipped when empty, so recorded sessions serialize and replay byte for byte; no fixture is regenerated.
- [The brief's "dialog's current rule"] → resolved as D4 and flagged; if the owner wanted the whole Apply undoable, only `document-properties` and `undo-redo` deltas change, not the model.
- [Hex in upper case from a file] → read in lower case: a hand-written file is rewritten in lower case on the next save (repeatable from then on).

## Migration Plan

No migration: older files read with six empty slots and no reference; files written by this version open in older versions with the same colors (the two new members are ignored and dropped by their next save). Rollback is a revert of the change.
