# Proposal

## Why

The editor draws only a Base (one outline), a Turf, one placeholder Crew bar and a post-it. A practitioner cannot yet rebuild a Base-level unFIX diagram (`unfix/images/modele-complet-base.png`): the other Crew types, the Forums and the three other Base outlines are missing, and no shape shows the pictogram or the label that the visual norm gives it (V4, V5, V8 in `unfix/02-lire-le-schema.md`). The toolbar is made of text buttons, which cannot hold about twenty-five shapes and does not match how the unFIX kit shows its shapes (a tile per type).

## What Changes

- Add the remaining shapes of the Base level, each as a new row of the table of definitions (no change to the rules of interaction):
  - the three other Base outlines: Strongly Aligned (long dashes), Loosely Aligned (short dashes), Fully Segregated (dotted); the existing Base is the Fully Integrated one (solid) (V8, section 3.1 of `unfix/02-lire-le-schema.md`);
  - the six other Crew types: Governance, Platform (horizontal bars), Facilitation, Experience, Partnership (vertical bars), Capability (rounded block), with the fixed fills, orientations and kit proportions (V2, V3, V6). The existing Crew bar becomes the Value Stream Crew;
  - the ten Forum types, drawn as a white card with a double outline (V7): four have a shape in the kit (Regional, Functional, Market, Technological), six do not (Business Model, Channel, Customer Journey, Organizational, Product, Seasonal) and get the same card with a rim derived from their card color (evidence level I, to confirm by the owner).
- Draw a pictogram on Base (house), Turf (fence), every Crew and every Forum, at a fixed size that does not grow with the shape, anchored as the norm says: right end of a horizontal bar, bottom center otherwise (V4, V5).
- Give Base, Turf, Crews and Forums an editable free label, in the existing rich text, anchored at the top (V4, V11); the label never changes the size of the shape.
- Make Crews, Forums and Turf resizable (the kit says the shape is resized freely, V5). The Base stays non-resizable here. A resized member stops at contact with another Base, like a move (B2), and this is governed by its own document setting, on by default and independent of the Base non-overlap setting.
- Add that document setting (`memberNonOverlap`) with its own switch in the toolbar, next to the Base non-overlap switch.
- Replace the text toolbar by icons: file commands, the two switches and the language control become icon buttons with a tooltip and an accessible name; the palette becomes a left side panel with one icon tile per shape, grouped by family (Base, Forum, Turf, Crew, Post-it). No visible text is left in the toolbar except the names of the languages.
- Give each new kind its layer rank in the order of the layering L in `unfix/02-lire-le-schema.md`, with ranks in steps of 10 so that future layers fit between them: Base 20, Forum 30, Turf 40, Value Stream Crew 50, Governance and Platform Crews 60, Capability Crew and vertical Crews 70, Post-it 100 (it moves from rank 6 to the front of every unFIX shape); 80 and 90 stay free for avatars and annotations (L8). The existing rows are renumbered (2, 4, 5 become 20, 40, 50).

Out of this change (later changes): people (avatars, lead marker, Base marker), annotations (stars, lifecycle badges), Turf types, scaling levels (League, Crowd), titles and free text, images, connectors.

## Capabilities

### New Capabilities

- `unfix-shapes`: the Base, Crew and Forum types, their fill, outline, orientation, default size and layer rank, and how each is drawn (colors, double outline for Forums, Base dash patterns).
- `shape-icons`: the pictogram on a shape, its fixed size and its anchor, and how the label area is laid out around it.
- `icon-toolbar`: the icon-only toolbar (including the two switches) and the side palette: icons, tooltips, accessible names, grouping, pressed state.

### Modified Capabilities

- `shape-definitions`: the palette lists 23 kinds; a definition also says where the text sits and which pictogram the kind has; drawing from a definition covers Crews and Forums; the Crew bar is the Value Stream Crew.
- `shape-resize`: Crews, Forums and the Turf become resizable (minimum 40 by 40); only the Base of any type is not; a label never raises the minimum size.
- `base-non-overlap`: resizing a member (Crew, Forum) stops at contact with another Base, like a move, under a separate document setting with its own switch; the setting is saved in the file.
- `i18n`: names move from visible button text to tooltips and accessible names; the unFIX terms stay in English in the name of every kind.
- `post-it`: the edit mode opens the label of Bases, Turfs, Crews and Forums as well as the text of a post-it.

## Impact

- `crates/board-model/src/definitions.rs`: new rows, new parts `icon` and a text `area`, a second outline color for Forums; unit tests extended.
- `crates/board-model/src/lib.rs`: `Settings` gains `member_non_overlap`; `crates/board-core`: a `SetMemberNonOverlap` input, the text-driven minimum size and the growth apply only to kinds that ask for them, the resize minimum of the new kinds, the member resize clamp; hit-testing is unchanged (it reads the role).
- `src/app/board/scene.ts`: dashed ellipse outline, double outline, icon drawing, label area.
- `src/app/Toolbar.tsx`, new side palette, `src/i18n/{en,fr}.ts`: icon buttons, tooltips.
- `assets/pictos/` and `assets/README.md`: pictograms (existing placeholders plus a few new ones for the toolbar commands and the post-it), license records.
- Existing e2e tests that read the text of palette buttons (`i18n.spec.ts`) move to accessible names; parity fixtures are regenerated only if the recorded sessions change.
- No compatibility with files of earlier versions is kept: the application has no users other than its owner and no file has been saved. Existing kind keys are kept only to avoid churn in tests and recorded fixtures (see design D2).
