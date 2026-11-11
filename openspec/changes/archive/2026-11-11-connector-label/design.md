# Design

## Context

- See `proposal.md` for the owner's decisions (issue #146) and the scope; the requirements are in `specs/connectors/spec.md` and the deltas beside it.
- **The connector today** (`connectors-model` 0074, `connectors-draw` 0075, `connector-style` 0076): a row `connector` of `crates/board-model/src/definitions.rs` with `text: None`; `Shape.connector: Option<Connector>` holds `from`, `to`, `route` (`Elbow` | `Straight` | `Curve`), `points` (recomputed by `settled()` after every input) and the two heads. `crates/board-core/src/connectors.rs` holds the pure route functions: `route`, `curve_point`, `line_points(kind, points)` (the polyline of an elbow or straight route, the 64-step flattening of a curve), `distance_to_polyline`, `route_bounds`. The hit test (`Editor::hit`, `HitArea::Line`) reads `line_points`.
- **Texts today**: the row's `TextSpec` (font range, padding, line height, insets, alignment, colour, `grow`, `placement` `Inside` | `Below { gap, width }`, `plain`, `auto_font`, `vertical_align`, `area_share`). The edit mode (`editor_edit.rs`) opens any shape whose definition has a text part on a double click or Enter; `CommitText` stores the canonical text (an empty one removes the field) as one history entry. The page draws a text in a `foreignObject` (`scene.ts` `textNodes`), the overlay (`src/app/text/overlay.ts`) places the editor from an `EditBox` and `area.ts`, and the toolbar (`TextToolbar.tsx`) shows the font and colour sub-menus then `FormattingRow` (or only the two sub-menus for a `plain` text).
- **Measures as data** (decision 0013): the core asks the page to measure a text in `Delta::measure`, and the page answers with `Input::TextExtent { id, text, width, height }`, kept as session state (`extents`) for the hit test of a text drawn outside its box (the name of an avatar, `editor_avatar.rs` `wants_extent`, `settle_extents`, `name_hit`).
- **Export** (`src/app/export/`): the export copies the groups the scene draws (`exportParts`, `localBox`) and its box is the union of their boxes plus 32; the texts stay `foreignObject` text; filters are referenced by `url(#…)` inside the file.

## Goals / Non-Goals

**Goals:**

- One place for the geometry of a label: the core computes the point at a fraction of a route and the fraction of the nearest point, for the three routes, from the same `line_points` the drawing, the hit test and the box already read.
- No new `Input` variant: the label is opened by the existing double click and Enter, edited by `CommitText` and `SetTextColor`, measured by `TextExtent`, and slid by the existing pointer inputs.
- Optional fields with defaults, so that every file written so far opens unchanged in its fields.

**Non-Goals:**

- No second label, no label at a free point off the line, no turned label, no background box behind the text, no label font menu.
- No change of the routes, the heads, the style bar, the snap or the gestures of the earlier connector changes.
- No change of the key handling of the shared editor overlay (D9); no new `HostAdapter`, IPC, preload or menu entry (D12).

## Decisions

### D1. Where the requirements live

The brief lists `connectors`, `rich-text`, `text-box` and `export`. The label, its place, its size, its cut, its selection, its undo and its copy are added to `connectors`, with three modified requirements whose text contradicted the brief ("SHALL carry no text", "A double click or Enter on a selected connector SHALL open no text", the list of undoable changes). The scenario "A connector opens no text" keeps its name (the validator refuses to drop a scenario of a modified requirement) with the new behavior, as earlier changes did. The drag of the field is the movable text of a shape, so it is added to `text-box`; the short toolbar to `rich-text`; the export of the label and its cut to `export`. Two specs are touched beyond the list: `document-file` gets the file fields (every field of the file is written there), and `shape-definitions` "Every kind has a definition", whose scenario "The connector is a free element hit on its line that is never contained" says "carries no text" (the requirement is copied whole and only the text part and that scenario change).

### D2. Model: the text part of the row and `labelAt`

```rust
// definitions.rs
pub enum TextPlacement { Inside, Below { gap, width }, OnLine { max_width: f64 } }   // new variant
pub struct TextSpec { …, pub short_toolbar: bool }                                   // new field, false for every other row
// the connector row
text: Some(TextSpec { min_font: 14.0, max_font: 14.0, padding: 0.0, line_height: 1.3,
    area: insets(0,0,0,0), align: TextAlign::Center, color: "#000000", grow: false,
    opens_on_create: false, placement: TextPlacement::OnLine { max_width: 200.0 },
    plain: false, auto_font: None, vertical_align: None, area_share: None, short_toolbar: true })

// lib.rs
pub struct Connector { …,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "fraction")]
    pub label_at: Option<f64>,     // "labelAt"; absent is 0.5
}
impl Connector { pub fn label_at(&self) -> f64 { self.label_at.unwrap_or(0.5) } }
```

The fraction is connector data, so it goes in the `connector` field, which the settle, the move, the clipboard and the codec already carry whole (`..c.clone()` in the literals of `settled()`, `moved()` and `editor_connect.rs`, guarded in `connector-style`); a core test guards that a settle and a move keep it. The text and its colour are the existing `text` and `textColor` fields of the shape, so the text codec, the clipboard and the text colour command need no new field. The lenient reader `fraction` reads a number and clamps it to [0, 1], and anything else as absent, like `route`, `anchor` and `head`. The core stores `Some(t)` only when the connector has a text and `t` is not 0.5. The format version stays 2.

The toolbar subset is a field of the row (`short_toolbar`), read by the page, never the key `connector` (AGENTS.md: rules read the role, never the key). The placement on the line is a new `TextPlacement` variant because neither `Inside` nor `Below` describes a field centred on a point of a route.

Alternative: a free point for the label (rejected by the owner: the label is captive). Alternative: `labelAt` on `Shape` (rejected: only a connector has a route).

### D3. Core geometry: the point at a fraction and the nearest fraction

Two pure functions in `connectors.rs`, both over `line_points(kind, points)`:

```rust
pub fn point_at(kind: Route, points: &[[f64; 2]], t: f64) -> Pt     // t clamped to [0, 1]
pub fn fraction_of(kind: Route, points: &[[f64; 2]], p: Pt) -> f64  // the nearest point, as a fraction
```

`point_at` walks the polyline to the length `t × total`; `fraction_of` projects `p` on each segment, keeps the nearest (the first one on a tie, so the start wins) and returns the length to it over the total. A route of no length returns its first point and the fraction 0.5 is kept (a slide then changes nothing). For an elbow or a straight route the polyline is the route, so the result is exact; for a curve it is the 64-step flattening of `connector-style` (the same curve the board draws and hits), whose arc length differs from the true one by far less than the half unit of the specs. The functions are deterministic (same input, same bits) for the replay.

### D4. The field of a label in the core: measured extent, hit test

The core never lays text out. It asks the page to measure the label of a connector that has a text (`wants_extent` is true for a shape whose text spec is `OnLine`), and the page answers with the existing `TextExtent { id, text, width, height }`: the width of the widest line (at most 200) and the height of the lines. For a connector the extent is stale only when the text or the font changes, not when the box changes (the box of a connector follows its route, and a re-route must not ask for a new measure at every move). The **field** is the rectangle of that extent centred on `point_at(route, points, label_at)`; it is session state, never in the document. `Editor::hit` with `HitArea::Line` hits a connector on its line band or inside its field (`label_hit`), at its place in the paint order; the end handles keep winning before both. Until the extent of a label has arrived, the field is not hit (the line still is).

### D5. The slide gesture

A press on the field of a connector (D4), not on an end handle, starts a pending `Gesture::SlideLabel { id, before: Option<f64>, centre: Pt, press: Pt }`. Under the 4-pixel threshold the release is a click on the connector with the usual selection rules (a Shift click toggles it). Past the threshold, the connector is made the selection if it was not selected (a selected connector keeps the whole selection), and at each move the core sets `label_at = fraction_of(route, points, centre + (pointer − press))` on the document, as the drag of a text box changes the document live, with the magnet, the guides and the modifiers ignored. The release records one history entry (`Op::Modify` of the connector, before and after) unless the fraction is the one of the press; Escape puts `before` back, records nothing and ignores the rest of the gesture, as the end drag of `connectors-draw` does. The gesture hides the connector style bar and the end handles through the existing "gesture running" state of the delta. The offset from the press (not the pointer itself) is projected, so that the field does not jump to the pointer at the first move.

### D6. Opening, committing, emptying

The double click and Enter already open any shape whose definition has a text part (`open_for_editing`), so the connector opens once its row has one; the double click hits the connector on its line or its field (D4). No fraction is set at opening: an empty label sits at 0.5. `CommitText` on a connector stores the canonical text; when it is empty it also removes `label_at`, in the same entry, so that an emptied label leaves neither text nor fraction and a later one starts at 0.5; a session that changes nothing records nothing (existing rule). `min_height` is ignored for a connector (`grow` is false). The text colour is the existing command of the text toolbar, which applies to any shape with a text part.

### D7. Drawing the label and the cut

The page asks the gateway for the point of each label, through a new binding of `point_at` in `crates/board-wasm` (`connectorLabelPoint(route, points, t)`), so that the page draws the label where the core hits it, from one function (the scene receives it from the gateway, as it receives the layout; it imports no value from `core-pkg`). `scene.ts` draws, in the group of the connector, after the line and the heads:

- the label: a `foreignObject` (`data-part="label"`, `data-testid="text-<id>"`) the size of the measured field, centred on the point, with the `rich-text` HTML of the text at the size 14, the text colour or `#000000`, `text-align` of the paragraphs, no fill, no outline and no pointer event (the core hits it, D4);
- the cut: a `<mask id="cut-<id>" maskUnits="userSpaceOnUse">` holding a white rectangle over the box of the route grown by the reach of the heads and the stroke, and a black rectangle over the field grown by 4; the line and the head paths get `mask="url(#cut-<id>)"`. A connector with no text gets no mask. The mask is never a filled rectangle drawn over the line: what lies behind shows through.

The layout measures the label (`src/app/text/layout.ts`): the text laid out at 14 with a maximum width of 200, `overflow-wrap: anywhere`, and the width of the widest line, so that the drawing, the measure and the editor give the same field. The content key of a connector gains the text, the font, the text colour, `labelAt` and the measured size.

Alternative: two sub-paths that stop at the edge of the cut (rejected: a curve or an elbow can enter and leave the field several times, and the heads would need a second rule; one mask covers every case and survives the export).

### D8. The open label in the overlay

`area.ts` gives, for an `OnLine` placement, an edit box centred on the point of the label; `EditBox` gains the centre and the maximum width. The overlay lets the editor take `width: max-content` up to 200 document units at the zoom of the board, centred on the point (`translate(-50%, -50%)`), so that it grows from its centre as the text grows. While the label is open, the page draws the cut from the box of the editor (view state passed from the overlay to the scene, no input to the core), so the line is cut behind what the user types. The connector style bar and the end handles are hidden while a text is open (existing rules of the delta).

### D9. The short toolbar, and the keys of the editor

`ToolbarSession` gains `short: boolean`, from `short_toolbar` of the row. `TextToolbar` then shows the text colour sub-menu (no font sub-menu) and `FormattingRow` with a new `short` flag that leaves out the heading, bullet and link buttons; the vertical alignment group is absent because the row has no `vertical_align`. The editor keeps `textExtensions` and its key handling unchanged: the shortcuts and markers of headings, bullets and links still work in a label, and a label read from a file keeps any format the text holds. This is the simplest reading of "same toolbar subset as the other texts": the subset is the toolbar's, not the format's, and the shared overlay's key handling is not touched (the brief marks the change touchy only if it is).

Alternative: a third extension set (marks and alignment only) for labels (rejected for now: it changes the key handling of the shared overlay, makes the change touchy, and needs a rule for a heading read from a file; it can be added later without a file change).

### D10. Export

The export copies the groups of the scene, so the label (`foreignObject` text) and its mask are in the file with no code of their own; the mask is defined inside the group of its connector, so the file stays self-contained and its `url(#…)` refers to an element of the same file. The box of the export holds the field: `exportParts` reads the box of the group, which includes the `foreignObject`; if it does not, the connector part adds the field (a Vitest test checks it). The PNG is rasterized from the same SVG, as for every other text.

### D11. Copy, paste, duplicate, file

The clipboard copies the `connector` field and the `text` and `textColor` fields whole, so the label travels with no new code; tests guard it. The codec writes `document.json` through serde, so `labelAt` is written as the model says; a codec test guards that a document without a label is written byte for byte as before.

### D12. Shell

Nothing of this change depends on the shell: no `HostAdapter`, IPC, preload or menu change. The export and the save go through the existing `HostAdapter` paths.

### D13. Choices made where the brief is silent

- **Enter** opens the label of the only selected connector, as for every other text (the brief names the double click; Enter is the keyboard path of every text).
- A double click anywhere on the connector opens the label at its fraction (0.5 for a new one), not at the point of the double click.
- **Font size 14**, line height 1.3, default colour `#000000` (the default line colour), centred paragraphs; the field has no padding of its own, the 4 units are the cut only.
- **No font sub-menu**: the brief's list (bold, italic, underline, alignment, the colour palette) is read literally. A font read from a file is kept and drawn.
- The field is hit on the box of its lines, not on the cut; the cut hides the arrowheads too, not only the line.
- The slide projects the offset of the pointer from the press (D5), selects an unselected connector, keeps a larger selection and moves nothing else; Shift and Alt do nothing during it.
- The end handles, like the style bar, are hidden while the label is open and during a slide.
- Emptying the label also forgets its fraction.
- The field is not part of the box of the connector: the rectangle selection and the lasso keep taking a connector by its route.

### D14. Choices made during apply

- **The binding** takes the whole `connector` field: `connector_label_point(connector)` returns the point at its own `label_at()`, so that the default 0.5 is decided in one place (Rust).
- **`shortToolbar`** reaches the page as an optional field written only when true; `TextPlacement::OnLine` reaches it as `{ type: 'onLine', maxWidth }`.
- **An empty label** is a text with no letter, not only the empty string: the editor hands back an emptied centred paragraph as `::center::`, which the core stores as no text for a text placed on a line (and then forgets `labelAt`).
- **The drawn label** is laid out in the maximum width 200, as the measure does, and shifted left by where its widest line starts (`left` of the measure), inside a `foreignObject` the size of the field: with `pre-wrap` a hanging space moves a centred line by a few tenths of a unit in a box narrower than 200, so laying out at 200 is the only way to break and place the lines exactly as measured. The SVG text of a PNG export follows that shift.
- **The export part** of a connector is measured by its route (plus the half stroke and the reach of its heads) and carries the field of its label apart (`label`), so that the view box reaches exactly 32 beyond the field.
- **The end handles** hide while a text is open and while any gesture runs (`delta.dragging`), as the style bar does; the slide of a label is reported as a running gesture.
- **The anchor of the toolbar** of an open label is the box of its editor, centred on the point of the label.
- **The overlay** gives the scene the size of its editor after each change of the text (`setLabelEdit`), and the cut follows it; it is view state, never an input of the core.

## Risks / Trade-offs

- [The extent of a label arrives one input after its text] → until then the field is not hit and the page draws from its own measure; the e2e tests wait for the field before pressing it, and the replay records the `TextExtent` input like the name of an avatar.
- [The flattening of a curve is not its exact arc length] → 64 steps give an error far under the half unit of the specs; the drawing and the hit use the same flattening, so the label is always on the drawn curve.
- [A mask per labelled connector costs on a large board] → only connectors with a label get one; the fluidity budget of `connectors` is checked by the existing fluidity tests, which hold no label.
- [Measuring the widest line of a wrapped text differs between the measure and the drawing] → both use the same layout function and CSS (`max-content`, `max-width: 200px`, `overflow-wrap: anywhere`), and the e2e test of the wrapping reads the drawn field.
- [Heading shortcuts still work in a label although the toolbar hides them] → accepted (D9); the text format stays one format.

## Migration Plan

Additive. Files without a label open and save unchanged; an older build reading a newer file ignores `labelAt` (serde does not deny unknown fields) and draws the text of a connector nowhere, since its connector row carries no text part. No fixture is regenerated: the recorded sessions hold no label.
