# Design

## Context

State after `unfix-shapes-icon-toolbar` (decision 0014): 23 rows in the table of definitions (`crates/board-model/src/definitions.rs`), the core reads `role`, `primitive`, `text`, `resize` and never a key, the page draws a kind from its definition (`src/app/board/figure.ts`, shared by the scene and the palette tiles), the pictograms are text files read once by Vite and copied. A text session is a TipTap editor placed over the text area of the shape by `src/app/text/overlay.ts`, ended by `Input::CommitText` (one history entry), with its formatting toolbar in `src/app/text/TextToolbar.tsx`. The palette is generated from the table, grouped by `family`. Layer ranks 80 and 90 are free. See `proposal.md` for the why and the scope, `specs/avatars/spec.md` for the behavior.

Constraints: model, behavior and view stay separate (`layering.rs`, `layering.test.ts`); `board-model` is data only; only `BoardGateway` imports values from `src/core-pkg`; everything the user does is an `Input` that replays identically (no clock, no random source in the core); one gesture is one undo step; unFIX knowledge is cited (`unfix/02-lire-le-schema.md` P1, P2, P5; `unfix/17-regles-implicites.md` H1, H2), never copied; the product enforces no unFIX rule on people (no limit on Leads, "Not established").

Shell-dependent parts: none go through the `HostAdapter`. Faces are bundled files, the toolbar and the grid are page components, and nothing here reads the file system or the platform. The file is written by the existing codec (`HostAdapter` only moves the bytes, decision 0012).

## Goals / Non-Goals

**Goals:**
- The avatar is one new row of the table plus three small parts of data; no rule of interaction names it (hit, move, footprint, layer, delete, undo come from the definition).
- The toolbar and the grid are page code that decides no rule: each button sends one input, and the core makes the one history entry.
- A recorded session with avatars replays bit for bit natively, in Chromium and in WebKit (new parity fixture).

**Non-Goals:**
- Resize, copy and paste, photos, other image sets, colored discs, search in the grid, placement of avatars in a bar (see the proposal).
- Compatibility with an older file: the field is optional and no file of an earlier version is kept anyway.

## Decisions

### D1: The avatar is a kind (`avatar`), with its face and role as data of the shape

New row `avatar`: family `person` (a new `Family` value, only used by the palette), role **Member**, primitive `Ellipse`, layer **80**, default size **40 by 40** (confirmed by the owner, 2026-10-21), no pictogram, **no resize** (the definition has no `resize` part, so no handle is drawn and no resize gesture exists; nothing else writes the size of a shape, so it stays 40 by 40; the owner asked for no resize for now, 2026-10-21). Rules read the role, so move with the Base, delete and the layer need no code; the hit test needs one small rule (D4).

The face and the role are data of the shape, not of the kind:

```rust
// board-model, data only
pub struct Avatar { pub face: String, #[serde(default, skip_serializing_if = "is_false")] pub lead: bool }
// Shape gains:
#[serde(default, skip_serializing_if = "Option::is_none")] pub avatar: Option<Avatar>
```

`face` is the file stem of `assets/avatars/smyley/flat/` ("grinning-face"). The model holds a name and no image, like `icon.key` (decision 0014 D1); the core never checks that the face exists (the page owns the images), as it never checks that a pictogram exists.

The definition gains `avatar: Option<AvatarSpec>`: `default_face`, the disc fills (`member_fill` `#ffffff`, `lead_fill` `#d8d8d8`), the ring colors and the share of the disc taken by the face (0.7). A kind with this part gets an `Avatar` at creation. A shape whose kind has the part but no `avatar` data (a hand-written file) is read as a Member with the default face: reading never fails.

Alternatives considered:
- **Two kinds** (`avatar` and `avatarLead`), so that the role needs no new field. Rejected: changing the role would change the kind (an op the history does not have), the id and the paint order logic would have to carry it, and "Lead" is a state of the same person, not another symbol (H2: the image and the role are free of each other). The face needs a field in any case.
- **A free `props` map on `Shape`.** Rejected: untyped data in a model that is typed on purpose; one typed optional field is as cheap and is checked by the codec tests.
- **The role as an enum written as a string** (`"role": "lead"`) to leave room for other roles. Rejected for now: the only role the norm shows is the lead (P2), and "Captain", "Chair" and "Chief" are the same marker. A boolean is read and written as is; if a third look appears later, it is a change of one field with a serde alias.

### D2: Inputs; one entry in the history per gesture

The page sends these new inputs (all carry `t`, all travel in the log):

| Input | Effect |
|---|---|
| `SetAvatarFace { face, t }` | The only selected shape, if it has `avatar` data and another face: `Op::Modify`, one entry. Same face: nothing. |
| `SetAvatarLead { lead, t }` | Same, for the role. |
| `EditSelection { t }` | What Enter does today on the only selected shape: opens its text. The Name button and Enter share it. |
| `DeleteSelection { t }` | What the Delete key does today. The Delete button and the key share it. |

They reuse `Op::Modify` and the removal op of the history, so undo and redo need no new code. They act on the selection, as Delete does, so the toolbar needs no id. None is an undo step by itself except the first two and the delete. The name is written by the existing `CommitText` (D4).

Alternatives considered: sending the toolbar commands as synthetic key events (`KeyDown Delete`, `KeyDown Enter`). Rejected: the log would say a key was pressed that was not, and the next change of a shortcut would break a button.

### D3: The avatar is drawn from its definition, and says what it is with `data-` attributes

`figure.ts` gets one more primitive of drawing: the disc (ellipse), the double ring of a Lead (two circles: on the edge, and inset by 3 document units, 1.5 wide, black; values are editor choices to compare with `unfix/images/kit/kit-avatars-p1.png`), and the face as a nested `<svg>` of the size 0.7 × the disc, centered. The Fluent files are read once as text (`import.meta.glob`, the way the pictograms are), parsed once and copied. The scene and the palette tile call the same function.

The group of an avatar carries `data-face`, `data-role` (`member` or `lead`) and the disc `data-testid`, so that e2e tests read what is drawn without reading pixels (the way `data-fontsize` is used for the text fit). An unknown face is drawn as `default_face`; `data-face` keeps the stored name.

Cost: 125 files, 0.3 MB of text in the page bundle. Lazy loading per face was rejected: a face drawn after an async load flickers, and the picker needs them all. To measure at apply (build size); if it matters, the picker can load them on first open while the scene keeps the faces of the document.

### D4: The name is the `text` of the shape, plain, drawn under the disc

The name is the existing `text` field and the existing `CommitText`. Two small parts of data make it fit:

- `TextSpec.placement`: `Inside` (every kind today, the area is the box less the insets) or `Below { gap, width }`: the area is a rectangle of `width` centered on the box, starting `gap` under it. The avatar uses `Below { gap: 4, width: 96 }`, one line, font 12 (`min_font` = `max_font` = 12), black, centered, `grow` false. The drawn text, the fit and the overlay all compute their rectangle through the same function (`labelArea` in `scene.ts`, `areaOf` in `overlay.ts`: one change in each, they already mirror each other).
- `TextSpec.plain`: no formatting. The overlay builds the editor with `Document`, `Paragraph` and `Text` only, plus a key handler: Enter commits (it ends the session as Escape does, but through the same path as any leaving) and a pasted line feed becomes a space. The page writes the text with the existing codec, which escapes the characters of the format, so a name `*a*` is stored as written and read back as typed; the core and the format do not change. The formatting toolbar is not mounted for a `plain` kind.

The text is **absent until written**: no `text` is created at creation, `commit_text` already stores `None` for an empty text and does nothing when the text is as it was, which gives "never named draws nothing", "opening and leaving is not a change" and "emptying removes the name" for free. The scene draws a label only when `text` is present.

The name is outside the box, but **clickable while it exists, over the real extent of its text** (the owner, 2026-10-21; an invisible clickable field was refused). The rule is one line of data: a kind whose text has `placement: Below` adds the box of the drawn text to its hit area when the shape has a `text` whose extent the core knows. The hit test of a member then reads: the disc, or the box of the name. A press on the name selects the avatar, a drag from it moves the avatar and a double click on it opens the field, through the existing selection, drag and double-click code, because they all start from the hit test. The selection outline and the footprint of the Base stay the disc: the name is a label, not a part of the person's place in the Base (B2). A shape in front of the name (a later Post-it) is hit first, as for any shape. How the core learns the extent is D10.

Alternatives considered:
- **A taller box that holds the name.** Rejected: the box would grow when a name first appears (a size change that is not a user gesture), the disc would no longer be centered on the box, and the footprint and the move clamp would include empty space.
- **The name as a child shape** (a free label) linked to the avatar. Rejected: another kind, another id, a link to keep when the avatar moves, is deleted or is undone; the `text` field already exists on every shape.
- **A rich name** (the labels' editor). Rejected by the owner (2026-10-21): plain, one line.

### D10: The page tells the core how big a drawn text is (`TextExtent`)

The core has no layout engine (it depends on the fonts of the machine, 0013 D4), so the box of a drawn text can only come from the page, as data in the log, the way `TextMeasured` already does for the height of a resized post-it. The pattern is copied:

- **Request.** `Delta` gains `measure: Vec<ShapeId>`: the shapes that have a `text`, whose kind has a text with `placement: Below`, and whose extent the core does not know for the current text. A shape appears in the delta that makes its text new: a document seeded or opened, a committed name, an undo or a redo that changes it. The core remembers that it asked, so each shape is listed once per change of its text.
- **Answer.** `Input::TextExtent { id, text, width, height, t }`: the page measured `text` of shape `id` as drawn, in document units (the box of its letters at the fitted font size, cut at the width of the text area). The core keeps it in transient state (`extents`, by shape id, with the text it was measured for) and uses it only while it equals the current text of the shape. A reply for an unknown shape, for a text that is no longer the current one, or for a kind that does not ask is ignored. It is **not** in the document, not saved, not in the history and not an undo step; replacing a document, deleting the shape or changing its text drops it.
- **Use.** The hit test (D4) reads the extent. The box is placed from the text area and the alignment of the kind: centered in the area for a centered kind, from the left edge of the area for a left one; its top is the top of the area plus the padding, and it is as wide and as high as the reported extent.
- **Page.** After every delta whose `measure` is not empty, `BoardGateway` measures each shape with `TextLayout.extent(spec, text)` (a hidden element with the class of the drawn text, `white-space: nowrap`, the font size of the fit, width read, then cut at the width of the area; one line, which is all a plain kind has) and sends one `textExtent` per shape in the same task, as `measureResized` does, so the reply is in the log and a replay needs no layout. The seed of a document and the opening of a file also list their named avatars.

It is general on purpose (the owner: "useful later"): any kind that later draws text outside its box, or needs to hit-test its text, asks the same way. This change requests it only for `placement: Below`, and measures one line only.

Alternatives considered:
- **A fixed field rectangle from the definition** (96 by 20). Rejected by the owner: an invisible area around a short name would be clickable.
- **The page does the hit test of the name** and tells the core which shape was hit. Rejected: the hit test is a rule of the core and must replay; the pointer inputs would no longer be enough to reproduce a click.
- **The width stored in the document** with the name. Rejected: it depends on the fonts of the machine, so a saved value is wrong on another machine; the font size is not written either (0013).

### D5: The avatar toolbar and the grid are page components, from the selection the core reports

`delta.selection` already says which shapes are selected and `delta.changed` carries their data. The gateway keeps the last data of the drawn shapes (as `Scene` does) and exposes to the page a `selectedAvatar` in `UiState`: the id, the face, the role and the box in screen pixels, only when the selection is exactly one shape whose definition has the avatar part, nothing is being dragged (`handles` true is the same condition as for resize, `delta` carries a gesture flag to confirm in task 4.1) and no text is open (`delta.editing` is none). The toolbar is a new React component `AvatarToolbar`, placed like `TextToolbar` (above, below if no room, kept in the board area, screen pixels). The grid is a popover of the same component.

- **Buttons.** Face (shows the current smiley), Role (`aria-pressed`), Name (pencil), Delete (trash). The glyphs come from the Lucide set already used (`assets/pictos/`), with new files recorded in `assets/pictos/README.md` (the unit test that checks the README stays). Same `IconButton` and tooltip as the other toolbars.
- **Focus.** A press on a button does not take the focus from the board, as for the text toolbar; the grid buttons are the exception (they are real tab stops, so the keyboard can pick a face). Escape on an open grid closes the grid and does not reach the board; a press outside closes it and acts as it would have with no grid (as the language menu does, decision 0014 D5).
- **Grid.** 125 buttons in a CSS grid of 10 columns, a maximum height with scroll inside the board area. Names: `FACE_NAMES[language][face]`, in a new `src/i18n/faces.ts`, apart from the dictionaries because they are 2 × 125 entries that no component needs as typed `Key`s; a unit test checks that every file of `smyley/flat/` has a name in both languages and that names are unique per language. English names come from `assets/avatars/smyley/index.json`; **the French names are written by the editor and are to be reviewed by the owner**.
- **Layering rule respected.** The components import types only from `src/core-pkg`; the gateway relays the commands.

### D6: Palette and family

`Family` gains `person` (no rule reads it, decision 0014 D1); `Palette.tsx` lists it between `crew` and `note`; the dictionaries get `palette.family.person` ("Avatars" / "Avatars") and `kind.avatar` ("Avatar" / "Avatar"). The tile draws a white disc with the default face through the same figure function as the shape (decision 0014 D4).

### D7: Where the avatar belongs, and its footprint

It is a Member created inside a Base like a Crew (`parent_for` already handles it: the last container whose outline contains the center). Like any member, it adds to the footprint of its Base (B2 in `unfix/17-regles-implicites.md`); an avatar dropped half outside its Base pushes the footprint out. This follows the existing member rule and needs no code; it is noted because it is visible (the Base non-overlap stops a move at contact with another Base) and because the open question "most avatars" for the parent Base (`docs/open-questions.md`) becomes testable now. It has no resize, so the member resize rule (`Settings.member_non_overlap`) does not apply, and the footprint is the disc whatever the name.

### D8: Licensing

Fluent Emoji Flat is MIT; the notice (`assets/avatars/smyley/LICENSE-fluentui-emoji.txt`) must travel with copies of the files. The face files are bundled in the page, so the build ships the notice in a `THIRD_PARTY_NOTICES` file (task 8.2); there is no About screen yet, and none is added here. **The owner must confirm before shipping** the point written in `assets/README.md`: Fluent Emoji is a Microsoft project under MIT and not the Office icon library that `AGENTS.md` forbids. The other three sets (Twemoji, OpenMoji, Noto) are not bundled.

### D9: Parity and layering tests

A new recorded session `avatars` (create, change the face, change the role, name, edit, delete, undo and redo) goes with the fixtures and replays natively (`cargo test`) and in both browsers; the five older fixtures must replay unchanged (the new inputs and fields are added, no existing one changes). `layering.rs` and `layering.test.ts` must still pass: `Avatar` is data in `board-model`, the rules for it are in `board-core`, the images are in the page.

## Risks / Trade-offs

- **The measure depends on the fonts of the machine** → the box can be a unit or two off if a font loads after the measure; the page measures again when the name changes, and the box is only a click target, not a drawn shape. Until the first measure arrives (a few milliseconds after a file is opened) a named avatar is hit on its disc only.
- **The name box can cover a small shape under it** (a Crew bar just below the avatar) → the avatar is in front, as the layering says, and the box is only as wide as the letters.
- **125 SVGs in the bundle (0.3 MB)** → measured at apply; lazy loading in the picker is the fallback (D3).
- **French face names are mine** (125 labels) → listed as "to confirm by the owner"; the unit test only guards completeness, not wording.
- **The ring dimensions are not in `unfix/`** (it only says "double contour", P2) → editor values, recorded in the table with the other placeholders and in decision 0015 when the change is archived.
- **A toolbar over a Base outline and a Crew bar** can cover the shapes under it → same as the text toolbar: above the avatar, below when there is no room; it hides while dragging.
- **Escape has two meanings** (close the grid, then leave the selection) → the grid takes the first Escape only; tested ("Escape closes the grid only").
- **Plain editor and the stored format** → the name goes through the same codec as every text, so a name written by a later version with marks would read as marks and draw as plain text; accepted (reading never fails).
- **Face identifiers are a public format** from now on (written in the file) → they are the file stems of the Fluent set, which are stable names; if the set changes, an alias table maps old names.
