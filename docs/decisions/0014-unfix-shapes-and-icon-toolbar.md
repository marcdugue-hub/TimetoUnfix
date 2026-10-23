# 0014 - The unFIX shapes, pictograms and labels, member resize, and the icon toolbar

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `unfix-shapes-icon-toolbar`, 2026-10-20). The owner decided before the design: the side palette grouped by family, no visible text in the toolbar, two independent switches (Base rule and member resize rule), the Base kept non-resizable, and the four existing kind keys kept (2026-10-20).

## Context

After `rich-post-it` (0013) the table held four rows (Base, Turf, Crew bar, Post-it) and the toolbar was one row of text buttons. A practitioner could not yet rebuild the Base-level reference diagram (`unfix/images/modele-complet-base.png`), and about twenty-five buttons with words do not fit in a row.

## Decision 1: a new shape is a new row, and the parts are data

The table now holds 23 rows: the four Bases, the ten Forums, the Turf, the seven Crews and the Post-it. Nothing in the rules reads a key; the core reads `role`, `resize`, `text.grow` and `text.opens_on_create`. New parts of `ShapeDef`, all plain data in `board-model` (the layering test still passes):

- `family` (`base | forum | turf | crew | note`): groups the palette. No rule reads it.
- `icon { key, size, gap, anchor, color }`: the model holds a key and no image. `gap` is an addition to the design (D1 listed four fields): the label area leaves room for the pictogram **and** its gap, so the number belongs next to the insets that depend on it and not in the page.
- `text` gains `area` (insets), `align`, `color`, `grow` and `opens_on_create`.
- `style` gains `rim` (the outer line of a Forum) and `linecap` (round dots of a Fully Segregated Base).

Layer ranks are in steps of ten: Base 20, Forum 30, Turf 40, Value Stream 50, Governance and Platform 60, Capability and the vertical Crews 70, Post-it 100. 80 and 90 stay free for avatars, stars and badges (L8). The rank is never written in the file. The keys `base`, `turf`, `crewBar` and `postIt` are kept (design D2); only their names in the dictionaries change.

## Decision 2: labels never change a shape; only the post-it grows

`grow` is true only for the Post-it. `CommitText` grows a shape and `TextMeasured` raises the minimum size only for a kind with `grow`; a Crew, a Forum, a Turf or a Base is cut at the edge of its label area and keeps its size. `opens_on_create` is true only for the Post-it, so creating a Crew does not open the edit mode, but a double click or Enter does (all 23 kinds carry text; a Base opens on its outline only, because its interior is not hit).

The label area is the box less the insets of the kind, so that it avoids the pictogram. The drawn text, the fit and the editor overlay all work on that rectangle (rule of 0013 D4 and D5). The font range of a label is 8 to 14. The page sends `TextMeasured` during a resize only for a kind that grows, which keeps the log of a Crew resize free of inputs the core would ignore.

The default alignment of a label is **not** a drawing default: it is the alignment the paragraphs typed in the editor take (`TextAlign.defaultAlignment` of the session). A centered paragraph is stored with `::center::` like any other, a left one with no marker, and a text read from a file with no marker is drawn left. The format of 0013 does not change.

## Decision 3: the resize of a member stops at another Base, under its own setting

`Settings.member_non_overlap` (on by default through a serde default, so older documents read) is independent of `non_overlap`: the resize reads only the first, the move and the creation only the second. `Input::SetMemberNonOverlap` mirrors `SetNonOverlap` (a document setting carried by `Delta`, never an undo step). A resized Crew or Forum is a part of the footprint of its Base (B2), so it may not overlap any part of another Base. `ResizeClamp` in `geometry.rs` reuses the search of the move clamp (`farthest_free`: 64 samples then a bisection, no sliding), taken out of `TranslateClamp` without changing its arithmetic: the four older parity fixtures replay unchanged. As for a move, a Base whose footprint already overlaps the member's Base when the gesture starts never constrains it, so the user can always get out. A Turf, a Post-it and a member with no Base are not constrained. The Base itself is not resizable (the kit offers three sizes; a Base resize would need a rule for its members). That last point is reversed by 0022: the Base of every type is resizable, its members scale with it, and the clamp now follows the whole footprint.

## Decision 4: how a kind is drawn, once

`src/app/board/figure.ts` draws the figure of a definition: an ellipse with a dash pattern for a Base, a rounded rectangle for a Crew, the double outline for a Forum. The scene and the palette tiles call the same function, so a tile cannot disagree with its shape. The double outline is **three** elements, not the two of the design: the rim (pastel, 6 px) under, the white card that hides its inside half, and the black line (2 px) on the edge, so that the black is the inner line (V7). With two strokes centered on the same edge the pastel would also show inside the black.

Pictograms are the placeholder set, read once as text by Vite (`import.meta.glob`), parsed once and copied. A pictogram is a nested `<svg>` of the size and at the anchor of its kind (V4, V5); it takes no pointer event. `assets/pictos/README.md` records every file (a unit test checks it): the toolbar glyphs and the Post-it tile are Lucide, ISC.

## Decision 5: the toolbar is made of icons, the palette has its own column

Every command is an icon button with an accessible name and a tooltip (after the pointer rests for 400 ms, and at once on keyboard focus; `title` alone does not show on focus). The tooltip is placed in screen coordinates from the box of the button, because the palette scrolls and would clip it. The two switches show their state with the glyph (`ungroup` and `combine` for the Bases, `scaling` and `expand` for the member resize) and with `aria-checked`. The language control is a button with a menu of `menuitemradio` entries, named in their own language; Escape closes it and does not reach the board.

The design had the palette as a panel on top of the board. It is a **column to the left of the board** instead: a panel on top would hide the shapes of the first 128 pixels, exactly where a diagram starts, and most of the e2e gestures of the project press there. The board, the text editor and the formatting toolbar share one area (`board-area`), so the editor is placed against the board and not the page. Two small behaviors came with it: a press on the board returns the focus from a button (the press prevents the focus change, and Enter would otherwise go to the stale button), and the board does not take Enter or Space typed on a button or a menu entry.

## Names

The names contain the unFIX term of the family in both languages. The French cards give titles for the Base types (*Intégrée*, *Fortement alignée*, *Faiblement alignée*, *Fractionnée*), the Forum types and the Crew types (`unfix/11-complements-librairie-patterns-fr.md`), so they are used: "Base fortement alignée", "Forum régional", "Crew chaîne de valeur". The Business Model Forum keeps its English title, and Customer Journey is "Forum expérience utilisateur" as the card says. To confirm by the owner.

## Values chosen by the editor (not unFIX facts)

All in the table, one line each: the rim of the six Forums the kit does not draw (a pastel of the card frame colour, evidence level I); the tint of the Forum pictogram (a darker tone of the rim); the default Forum format (143 x 226); the icon sizes (Crew bars 28, vertical bars 32, Capability and Forums 40, Turf 36, Base 56) and their gap (8); the label font range (8 to 14); the dash patterns (`14 8`, `6 5`, `0.1 5` with round caps); the Capability radius (14 against 6); the minimum size (40 by 40); the default alignment of a label (left on the three horizontal bars, centered elsewhere); the layer ranks.

## Measures

Fluidity (`e2e/fluidity.spec.ts`, baseline of 200 shapes with every third member replaced by a Governance Crew, a Market Forum or a Capability Crew, limit 8 ms at p95 per move), Chromium on a development machine: free drag 0.4 ms, drag against an obstacle 3.8 ms, resize of a post-it with 200 words 1.9 ms, and the new resize of a member against an obstacle (a Crew grown toward another Base among nine) 1.2 ms. WebKit on the same machine (millisecond resolution): free drag 1 ms, drag against an obstacle 4 ms, resize of a post-it with text 4 ms, resize of a member against an obstacle 1 ms. The frame interval stays at the idle one in both engines.

## Consequences

- A kind is a row. The next kinds (Turf types, League and Crowd shapes, the Base marker) need no new rule if they fit the existing parts.
- The parity fixture `unfix-shapes` records a Forum, a Crew with a label, a Turf and a Base, a free resize, a resize that stops at contact and the member switch off and on; it replays bit for bit natively, in Chromium and in WebKit, and the four older fixtures are unchanged.
- No compatibility with files of earlier versions is kept (the owner, 2026-10-20: nobody uses the application and no file has been saved). The `formatVersion` stays at its value.
