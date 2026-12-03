//! The geometry of the text box of a label and of the name of an avatar (spec `text-box`, design
//! D2 and D3): the default area of a kind, the frame a box may occupy, the conversion between the
//! stored unit and document units, and the clamp, move and resize. Pure arithmetic in `f64`; the
//! page draws and relays, and the fit stays in the page.

use board_model::{Shape, TextAlign, TextPlacement, TextSpec, VerticalAlign};

use crate::geometry::Pt;
use crate::resize::{Handle, Limits, Rect, resized as resize_rect};

/// The smallest width a text box may have, in document units.
pub const MIN_W: f64 = 24.0;

/// The four numbers of a text box as the document stores them.
pub type Stored = board_model::TextBox;

/// The text part a shape is drawn with: the label of its kind, or the name below the ring of a
/// marker (spec `base-marker`, design D5).
fn spec_of(shape: &Shape) -> Option<TextSpec> {
    crate::membership::text_spec(shape)
}

/// True when the kind may carry a text box: it carries text, its text does not grow its shape
/// (a Post-it and a free text have no box of their own, design D1), it does not sit on the line of
/// a connector, and it is not a marker, whose
/// name is below its ring and whose four numbers wait for the Base (spec `base-marker`).
pub fn storable(shape: &Shape) -> bool {
    !crate::membership::is_marker(shape)
        && spec_of(shape).is_some_and(|spec| {
            // The label of a connector carries no text box: its fraction is its only place
            // (connector-label, design D5).
            !spec.grow && !matches!(spec.placement, TextPlacement::OnLine { .. })
        })
}

/// True when the text of the kind lies outside its box (the name of an avatar).
fn below(shape: &Shape) -> bool {
    spec_of(shape).is_some_and(|spec| matches!(spec.placement, TextPlacement::Below { .. }))
}

/// The minimum width and height of the box of a shape, in document units: 24 wide and one line of
/// the smallest font of the kind.
pub fn minimum(shape: &Shape) -> (f64, f64) {
    match spec_of(shape) {
        Some(spec) => (MIN_W, spec.min_font * spec.line_height),
        None => (MIN_W, 0.0),
    }
}

/// The area of the text of a kind in document units, from the origin of the shape: the box less
/// the insets for a label, the field under the disc for an avatar.
fn area_of(shape: &Shape) -> Rect {
    let Some(spec) = spec_of(shape) else {
        return Rect {
            x: 0.0,
            y: 0.0,
            w: 0.0,
            h: 0.0,
        };
    };
    match spec.placement {
        TextPlacement::Inside => {
            // The shares of the box first (the rectangle inscribed in a free shape, shapes-core
            // design D7), then the fixed insets of the kind.
            let s = spec.area_share.unwrap_or(board_model::Insets {
                top: 0.0,
                right: 0.0,
                bottom: 0.0,
                left: 0.0,
            });
            let a = spec.area;
            let left = shape.w * s.left + a.left;
            let top = shape.h * s.top + a.top;
            let right = shape.w * s.right + a.right;
            let bottom = shape.h * s.bottom + a.bottom;
            Rect {
                x: left,
                y: top,
                w: (shape.w - left - right).max(0.0),
                h: (shape.h - top - bottom).max(0.0),
            }
        }
        TextPlacement::Below { gap, width } => Rect {
            x: (shape.w - width) / 2.0,
            y: shape.h + gap,
            w: width,
            h: spec.line_height * spec.max_font,
        },
        // The label of a connector sits on its route, not in the box of its shape: it has no area
        // there and carries no text box (connector-label, design D4, D5).
        TextPlacement::OnLine { .. } => Rect {
            x: 0.0,
            y: 0.0,
            w: 0.0,
            h: 0.0,
        },
    }
}

/// The default text area of a kind in document units, from the origin of the shape: the box less
/// the insets of a label, the field under the disc of an avatar (design D1).
pub fn area(shape: &Shape) -> Rect {
    area_of(shape)
}

/// The alignment the tight box is anchored by: where the text sits in the default area, as the
/// scene draws it. A text is drawn with the alignment of its paragraphs (a paragraph with no
/// marker is left), so the box is left-anchored as soon as one paragraph starts at the content
/// left, and centred when every paragraph is centred — which is the default that a kind gives the
/// paragraphs the user types. A plain text (the name of an avatar) carries no marker: it takes the
/// alignment of its kind.
fn anchor(shape: &Shape, spec: &TextSpec) -> TextAlign {
    if spec.plain {
        return spec.align;
    }
    let text = shape.text.as_deref().unwrap_or_default();
    let left = crate::richtext::read(text)
        .paragraphs
        .iter()
        .any(|p| p.align == crate::richtext::Align::Left);
    if left {
        TextAlign::Left
    } else {
        TextAlign::Center
    }
}

/// The default vertical alignment a text specification offers, or `None` when its kind offers no
/// choice (spec `shape-definitions`, design D1).
pub fn offers_vertical_align(spec: &TextSpec) -> Option<VerticalAlign> {
    spec.vertical_align
}

/// The alignment a specification gives a shape that holds `choice`: the choice, else the default
/// of the kind; `None` for a kind that offers none.
pub fn effective_vertical_align_for(
    spec: &TextSpec,
    choice: Option<VerticalAlign>,
) -> Option<VerticalAlign> {
    offers_vertical_align(spec).map(|default| choice.unwrap_or(default))
}

/// The effective vertical alignment of a shape, or `None` when its text offers none: a Post-it, a
/// free text, a name, a Base drawn as a marker. It reads the definition and never the key.
pub fn effective_vertical_align(shape: &Shape) -> Option<VerticalAlign> {
    effective_vertical_align_for(&spec_of(shape)?, shape.vertical_align)
}

/// What the field of a shape becomes when `value` is chosen (design D2): `None` when nothing
/// changes (the kind offers no choice, or the value is already the effective one), `Some(new
/// field)` otherwise, the default of the kind removing the choice.
pub fn vertical_align_after(
    spec: &TextSpec,
    choice: Option<VerticalAlign>,
    value: VerticalAlign,
) -> Option<Option<VerticalAlign>> {
    let default = offers_vertical_align(spec)?;
    if effective_vertical_align_for(spec, choice) == Some(value) {
        return None;
    }
    Some((value != default).then_some(value))
}

/// The tight box of a text from the measured rectangle of its letters, in document units (design
/// D2): the letters plus the padding of the kind on each side, at least the minimum size of the
/// box, never larger than the default area, anchored where the text sits in that area — the left
/// edge for a left-aligned text, centred in the area for a centred one, which is also the field
/// under the disc of an avatar. Vertically it lies where the aligned text sits (spec `text-box`,
/// design D4): the top of the area for top, the middle of the area less half the box for middle,
/// the bottom of the area less the box for bottom, and never outside the area. `None` for a shape
/// that carries a text box, for an empty text and for a kind whose text grows its shape (a
/// Post-it, a free text).
pub fn auto(shape: &Shape, measured: (f64, f64)) -> Option<Rect> {
    let spec = spec_of(shape)?;
    if !storable(shape) || shape.text_box.is_some() {
        return None;
    }
    if shape.text.as_deref().is_none_or(str::is_empty) {
        return None;
    }
    let (mw, mh) = measured;
    if !(mw.is_finite() && mh.is_finite() && mw >= 0.0 && mh >= 0.0) {
        return None;
    }
    let area = area_of(shape);
    let (min_w, min_h) = minimum(shape);
    let pad = 2.0 * spec.padding;
    let w = (mw + pad).clamp(min_w, area.w.max(min_w));
    let h = (mh + pad).clamp(min_h, area.h.max(min_h));
    let x = match anchor(shape, &spec) {
        TextAlign::Left => area.x,
        TextAlign::Center => area.x + (area.w - w) / 2.0,
    };
    let y = match effective_vertical_align(shape) {
        Some(VerticalAlign::Middle) => area.y + (area.h - h).max(0.0) / 2.0,
        Some(VerticalAlign::Bottom) => area.y + (area.h - h).max(0.0),
        Some(VerticalAlign::Top) | None => area.y,
    };
    Some(Rect { x, y, w, h })
}

/// The rectangle a box may occupy, in document units from the origin of the shape: the box of the
/// shape for a label, the union of the disc and the default field for an avatar (design D2).
pub fn frame(shape: &Shape) -> Rect {
    let area = area_of(shape);
    if !below(shape) {
        return Rect {
            x: 0.0,
            y: 0.0,
            w: shape.w,
            h: shape.h,
        };
    }
    let min_x = 0.0_f64.min(area.x);
    let min_y = 0.0_f64.min(area.y);
    let max_x = shape.w.max(area.x + area.w);
    let max_y = shape.h.max(area.y + area.h);
    Rect {
        x: min_x,
        y: min_y,
        w: max_x - min_x,
        h: max_y - min_y,
    }
}

/// The default box of a kind, in the unit the document stores.
pub fn default_box(shape: &Shape) -> Stored {
    store(shape, area_of(shape))
}

fn resolve_stored(shape: &Shape, stored: Stored) -> Rect {
    if below(shape) {
        return Rect {
            x: stored.x,
            y: stored.y,
            w: stored.w,
            h: stored.h,
        };
    }
    Rect {
        x: stored.x * shape.w,
        y: stored.y * shape.h,
        w: stored.w * shape.w,
        h: stored.h * shape.h,
    }
}

/// The box of a shape in document units from its origin: the stored one when the shape carries one,
/// else the default area of its kind. A kind whose text grows its shape never has a box: it always
/// resolves to its area (design D1). Without a measure this is the box before the page answered.
pub fn resolve(shape: &Shape) -> Rect {
    resolved(shape, None)
}

/// The box of a shape in document units: the stored one, the tight box of an auto label from the
/// measure the page reported, or the default area of its kind while no measure is known (design
/// D1).
pub fn resolved(shape: &Shape, measured: Option<(f64, f64)>) -> Rect {
    if !storable(shape) {
        return area_of(shape);
    }
    if let Some(stored) = shape.text_box {
        return resolve_stored(shape, stored);
    }
    measured
        .and_then(|m| auto(shape, m))
        .unwrap_or_else(|| area_of(shape))
}

/// The stored unit of a document rectangle.
pub fn store(shape: &Shape, rect: Rect) -> Stored {
    if below(shape) {
        return Stored {
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
        };
    }
    Stored {
        x: if shape.w > 0.0 { rect.x / shape.w } else { 0.0 },
        y: if shape.h > 0.0 { rect.y / shape.h } else { 0.0 },
        w: if shape.w > 0.0 { rect.w / shape.w } else { 0.0 },
        h: if shape.h > 0.0 { rect.h / shape.h } else { 0.0 },
    }
}

/// The box brought inside the frame, floored at the minimum size. A box that sticks out on the
/// left or the top is moved back; one that sticks out on the right or the bottom is cut.
pub fn clamp(shape: &Shape, rect: Rect) -> Rect {
    let f = frame(shape);
    let (min_w, min_h) = minimum(shape);
    let max_w = f.w.max(min_w);
    let max_h = f.h.max(min_h);
    let x = rect.x.max(f.x).min(f.x + max_w - min_w);
    let y = rect.y.max(f.y).min(f.y + max_h - min_h);
    Rect {
        x,
        y,
        w: rect.w.max(min_w).min(f.x + f.w - x).max(min_w),
        h: rect.h.max(min_h).min(f.y + f.h - y).max(min_h),
    }
}

/// The box moved by `delta` document units, clamped to its bounds; the size never changes.
pub fn moved(shape: &Shape, start: Stored, delta: Pt) -> Stored {
    let rect = resolve_stored(shape, start);
    let f = frame(shape);
    let x = (rect.x + delta.x).clamp(f.x, (f.x + f.w - rect.w).max(f.x));
    let y = (rect.y + delta.y).clamp(f.y, (f.y + f.h - rect.h).max(f.y));
    store(
        shape,
        Rect {
            x,
            y,
            w: rect.w,
            h: rect.h,
        },
    )
}

/// The box resized by a drag of `handle` from `start`, with the same arithmetic as a shape, the
/// minimum size and the frame. Shift and Alt have no effect here (spec `text-box`).
pub fn resized(shape: &Shape, start: Stored, handle: Handle, delta: Pt) -> Stored {
    resized_with(shape, start, handle, delta, false, false)
}

/// The same, with the modifiers the spec ignores: kept in the signature so that the rule is
/// written and tested, never read.
pub fn resized_with(
    shape: &Shape,
    start: Stored,
    handle: Handle,
    delta: Pt,
    _shift: bool,
    _alt: bool,
) -> Stored {
    let rect = resolve_stored(shape, start);
    let (min_w, min_h) = minimum(shape);
    let limits = Limits {
        min_w,
        min_h,
        ratio: None,
        shift_ratio: None,
    };
    let mut next = resize_rect(rect, handle, delta, false, false, limits);
    if below(shape) {
        // The name of an avatar stays one line: only its width follows the handle.
        next.y = rect.y;
        next.h = rect.h;
    }
    store(shape, clamp(shape, next))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::geometry::pt;
    use board_model::{KindId, ShapeId};

    /// The shape a geometry test uses: a kind and a box, no text (the geometry never reads it).
    fn shape_of(kind: &str, w: f64, h: f64) -> Shape {
        Shape {
            id: ShapeId::new("s"),
            kind: KindId::new(kind),
            parent: None,
            x: 0.0,
            y: 0.0,
            w,
            h,
            angle: None,
            text: None,
            avatar: None,
            fill: None,
            icon_fill: None,
            font: None,
            text_color: None,
            vertical_align: None,
            text_box: None,
            stroke: None,
            stroke_width: None,
            dash: None,
            radius: None,
            no_fill: None,
            connector: None,
            number: None,
            asset: None,
            text_fit: false,
            color_refs: None,
            font_size: None,
            locked: false,
            name: None,
            group: None,
        }
    }

    fn close(a: f64, b: f64) {
        assert!((a - b).abs() < 1e-9, "{a} != {b}");
    }

    fn close_rect(a: Rect, b: Rect) {
        close(a.x, b.x);
        close(a.y, b.y);
        close(a.w, b.w);
        close(a.h, b.h);
    }

    fn rect(x: f64, y: f64, w: f64, h: f64) -> Rect {
        Rect { x, y, w, h }
    }

    /// The text part of a kind, or a test failure.
    fn test_spec(shape: &Shape) -> TextSpec {
        board_model::definition(&shape.kind)
            .and_then(|d| d.text)
            .expect("text")
    }

    /// The one line of the smallest font of a kind.
    fn line(shape: &Shape) -> f64 {
        let spec = test_spec(shape);
        spec.min_font * spec.line_height
    }

    /// The default area of a kind in document units, computed from the insets here, so that the
    /// test of the geometry does not read the function it tests.
    fn test_area(shape: &Shape) -> Rect {
        let spec = test_spec(shape);
        match spec.placement {
            TextPlacement::Inside => {
                let a = spec.area;
                rect(
                    a.left,
                    a.top,
                    shape.w - a.left - a.right,
                    shape.h - a.top - a.bottom,
                )
            }
            TextPlacement::Below { gap, width } => rect(
                (shape.w - width) / 2.0,
                shape.h + gap,
                width,
                spec.line_height * spec.max_font,
            ),
            TextPlacement::OnLine { .. } => todo!(),
        }
    }

    /// The area of a shape compared with an expected rectangle to within a micro unit.
    fn assert_area(shape: &Shape, expected: Rect) {
        let a = area(shape);
        for (got, want) in [
            (a.x, expected.x),
            (a.y, expected.y),
            (a.w, expected.w),
            (a.h, expected.h),
        ] {
            assert!((got - want).abs() < 1e-6, "{a:?} != {expected:?}");
        }
    }

    // Spec `shapes`, "A free shape carries a label edited like a Crew label": the default text
    // area of a free shape is the rectangle inscribed in its figure, as shares of its box.

    #[test]
    fn the_area_of_a_diamond_is_its_middle_half() {
        assert_area(
            &shape_of("shapeDiamond", 140.0, 100.0),
            rect(35.0, 25.0, 70.0, 50.0),
        );
    }

    #[test]
    fn the_area_of_a_triangle_is_its_lower_half() {
        assert_area(
            &shape_of("shapeTriangle", 120.0, 104.0),
            rect(30.0, 52.0, 60.0, 52.0),
        );
    }

    #[test]
    fn the_area_of_an_oval_is_its_inscribed_rectangle() {
        let share = 0.1464;
        assert_area(
            &shape_of("shapeOval", 160.0, 100.0),
            rect(
                160.0 * share,
                100.0 * share,
                160.0 * (1.0 - 2.0 * share),
                100.0 * (1.0 - 2.0 * share),
            ),
        );
        // The rectangle has its whole box.
        assert_area(
            &shape_of("shapeRect", 160.0, 100.0),
            rect(0.0, 0.0, 160.0, 100.0),
        );
    }

    #[test]
    fn the_default_area_of_a_free_shape_follows_a_resize() {
        assert_area(
            &shape_of("shapeDiamond", 280.0, 200.0),
            rect(70.0, 50.0, 140.0, 100.0),
        );
    }

    fn base() -> Shape {
        shape_of("base", 416.0, 400.0)
    }
    fn forum() -> Shape {
        shape_of("forumRegional", 143.0, 226.0)
    }
    fn turf() -> Shape {
        shape_of("turf", 393.0, 112.0)
    }
    fn bar() -> Shape {
        shape_of("crewBar", 452.0, 44.0)
    }
    fn vertical() -> Shape {
        shape_of("crewFacilitation", 56.0, 266.0)
    }
    fn capability() -> Shape {
        shape_of("crewCapability", 136.0, 128.0)
    }
    fn avatar() -> Shape {
        shape_of("avatar", 20.0, 20.0)
    }

    /// A shape of `kind` holding `text`: the geometry of the auto box reads the text and the box.
    fn labelled(kind: &str, w: f64, h: f64, text: &str) -> Shape {
        let mut shape = shape_of(kind, w, h);
        shape.text = Some(text.to_owned());
        shape
    }

    // ------------------------------------------------------------ the auto box

    /// The measured rectangle of "Ops" at the size the default area gives it: 30 by 18.2 document
    /// units (the letters, without the padding).
    const OPS: (f64, f64) = (30.0, 18.2);

    #[test]
    fn the_auto_box_hugs_the_letters() {
        // A Governance bar holding "Ops": the letters plus 4 units of padding on each side, at the
        // top left of the default area (4, 2, 400, 40).
        let shape = labelled("crewGovernance", 452.0, 44.0, "Ops");
        let tight = auto(&shape, OPS).expect("a box");
        close_rect(tight, rect(4.0, 2.0, 38.0, 26.2));
        let area = test_area(&shape);
        assert!(
            tight.x >= area.x && tight.y >= area.y,
            "{tight:?} in {area:?}"
        );
        assert!(tight.x + tight.w <= area.x + area.w);
        assert!(tight.y + tight.h <= area.y + area.h);
        // The stored text box of a width measurement of 0 is not the area: it hugs the padding.
        let empty = auto(&shape, (0.0, 0.0)).expect("a box");
        close(empty.w, MIN_W);
        close(empty.h, line(&shape));
    }

    #[test]
    fn the_auto_box_is_anchored_by_the_alignment() {
        // A left-aligned text starts where it starts: the left edge of the area.
        let bar = labelled("crewGovernance", 452.0, 44.0, "Ops");
        close(auto(&bar, OPS).expect("a box").x, test_area(&bar).x);
        // A centred text and the vertical bars centre the box on the area, and so does the name of
        // an avatar, under its disc. The text of a centred kind is the one the app writes: its
        // paragraphs carry the centre marker (`rich-text`).
        for shape in [
            labelled("base", 416.0, 400.0, "::center:: Payments"),
            labelled("forumRegional", 143.0, 226.0, "::center:: Chapter"),
            labelled("turf", 393.0, 112.0, "::center:: Field"),
            labelled("crewFacilitation", 56.0, 266.0, "::center:: Design"),
            labelled("crewCapability", 136.0, 128.0, "::center:: Ops"),
            labelled("avatar", 20.0, 20.0, "Alice"),
        ] {
            let area = test_area(&shape);
            let tight = auto(&shape, OPS).expect("a box");
            close(tight.x + tight.w / 2.0, area.x + area.w / 2.0);
            close(tight.y, area.y);
        }
        // The box follows the alignment of the text, not the default of the kind: a label centred
        // in a horizontal bar, or one returned to the left in a centred kind, keeps its letters.
        let centred_bar = labelled("crewGovernance", 452.0, 44.0, "::center:: Ops");
        let area = test_area(&centred_bar);
        let tight = auto(&centred_bar, OPS).expect("a box");
        close(tight.x + tight.w / 2.0, area.x + area.w / 2.0);
        let left_base = labelled("base", 416.0, 400.0, "Payments");
        close(
            auto(&left_base, OPS).expect("a box").x,
            test_area(&left_base).x,
        );
    }

    #[test]
    fn the_auto_box_keeps_the_minimum_size() {
        // A one-letter label: 24 wide, and one line of the smallest font high.
        for kind in ["crewGovernance", "base", "turf", "forumRegional", "avatar"] {
            let shape = labelled(kind, 452.0, 400.0, "A");
            let tight = auto(&shape, (3.0, 2.0)).expect("a box");
            close(tight.w, MIN_W);
            assert!(tight.h >= line(&shape) - 1e-9, "{}: {}", kind, tight.h);
            close(tight.h, line(&shape));
        }
    }

    #[test]
    fn the_auto_box_is_never_larger_than_the_default_area() {
        // A text wider and higher than the area: the box is the area.
        for shape in [
            labelled("crewGovernance", 452.0, 44.0, "Ops"),
            labelled("base", 416.0, 400.0, "Payments"),
            labelled("crewFacilitation", 56.0, 266.0, "Design"),
            labelled("avatar", 20.0, 20.0, "Alexandra Martin"),
        ] {
            let area = test_area(&shape);
            let tight = auto(&shape, (10_000.0, 10_000.0)).expect("a box");
            close_rect(tight, area);
        }
        // The name of an avatar is bounded by its field of 96 units.
        let name = labelled("avatar", 20.0, 20.0, "Alexandra Martin");
        close(auto(&name, (200.0, 200.0)).expect("a box").w, 96.0);
    }

    #[test]
    fn the_auto_box_does_not_exist_for_a_manual_box_or_an_empty_text() {
        let mut manual = labelled("crewGovernance", 452.0, 44.0, "Ops");
        manual.text_box = Some(Stored {
            x: 0.2,
            y: 0.1,
            w: 0.5,
            h: 0.5,
        });
        assert_eq!(auto(&manual, OPS), None);
        assert_eq!(
            auto(&labelled("crewGovernance", 452.0, 44.0, ""), OPS),
            None
        );
        assert_eq!(auto(&shape_of("crewGovernance", 452.0, 44.0), OPS), None);
        // A kind whose text is its box never has one.
        assert_eq!(auto(&labelled("postIt", 200.0, 200.0, "Note"), OPS), None);
        assert_eq!(auto(&labelled("text", 200.0, 20.8, "Free"), OPS), None);
    }

    #[test]
    fn the_first_gesture_stores_the_auto_box() {
        // The first move or resize stores the box the user sees: the tight box, as fractions of
        // the shape for a label, and the document units for an avatar.
        let shape = labelled("crewGovernance", 452.0, 44.0, "Ops");
        let tight = auto(&shape, OPS).expect("a box");
        let stored = store(&shape, tight);
        close(stored.x * 452.0, 4.0);
        close(stored.y * 44.0, 2.0);
        close(stored.w * 452.0, 38.0);
        close(stored.h * 44.0, 26.2);
        close_rect(resolve_stored(&shape, stored), tight);
        // Back from the manual mode to the auto mode: the document rectangle is the same.
        let mut manual = shape.clone();
        manual.text_box = Some(stored);
        assert_eq!(resolved(&manual, Some(OPS)), tight);

        let name = labelled("avatar", 20.0, 20.0, "Alice");
        let tight = auto(&name, (20.0, 10.4)).expect("a box");
        let stored = store(&name, tight);
        close(stored.x, tight.x);
        close(stored.w, tight.w);
        close_rect(resolve_stored(&name, stored), tight);
    }

    #[test]
    fn the_auto_box_matches_the_left_of_an_avatar_name() {
        // The name has no padding and one line: the letters, centred under the disc, never wider
        // than the 96-unit field of its kind.
        let name = labelled("avatar", 20.0, 20.0, "Alice");
        let tight = auto(&name, (20.0, 10.4)).expect("a box");
        let area = test_area(&name);
        // The field is (w - 96) / 2 = -38 wide 96 from the origin; the tight is centred in it.
        close(tight.x, area.x + (area.w - MIN_W) / 2.0);
        close(tight.w, MIN_W);
        close(tight.h, line(&name));
        close(tight.y, area.y);
        // A long name is cut at the field.
        let long = auto(&name, (200.0, 10.4)).expect("a box");
        close(long.w, 96.0);
        close(long.x, area.x);
    }

    // ------------------------------------------------------------ the default tight and the frame

    #[test]
    fn the_default_box_of_a_label_is_the_area_of_its_kind() {
        // An absent field resolves to the area of the kind, and the stored default is that area in
        // fractions of the shape: no shape carries a tight until the user moves or resizes one.
        for shape in [base(), bar(), forum(), turf(), vertical(), capability()] {
            assert_eq!(
                resolve(&shape),
                test_area(&shape),
                "{}",
                shape.kind.as_str()
            );
            let stored = default_box(&shape);
            let back = resolve_stored(&shape, stored);
            close_rect(back, test_area(&shape));
            // The stored unit of a label is a fraction of the shape, inside [0, 1].
            for value in [stored.x, stored.y, stored.w, stored.h] {
                assert!(
                    (0.0..=1.0).contains(&value),
                    "{}: {value}",
                    shape.kind.as_str()
                );
            }
        }
        close_rect(resolve(&base()), rect(100.0, 50.0, 216.0, 70.0));
        close_rect(resolve(&bar()), rect(4.0, 2.0, 400.0, 40.0));
        close_rect(resolve(&forum()), rect(4.0, 4.0, 135.0, 162.0));
        close_rect(resolve(&turf()), rect(4.0, 4.0, 385.0, 52.0));
        close_rect(resolve(&vertical()), rect(0.0, 4.0, 56.0, 210.0));
        close_rect(resolve(&capability()), rect(4.0, 4.0, 128.0, 64.0));
    }

    #[test]
    fn the_default_box_of_an_avatar_is_its_field() {
        let shape = avatar();
        close_rect(resolve(&shape), rect(-38.0, 24.0, 96.0, 10.4));
        // The stored unit of an avatar is the document unit: the four numbers are the tight.
        let stored = default_box(&shape);
        close(stored.x, -38.0);
        close(stored.y, 24.0);
        close(stored.w, 96.0);
        close(stored.h, 10.4);
        close_rect(resolve_stored(&shape, stored), resolve(&shape));
    }

    #[test]
    fn the_frame_of_an_avatar_is_the_union_of_the_disc_and_its_field() {
        // The disc is the tight of the shape, the field is centered under it; the union of the two is
        // where the name may go.
        close_rect(frame(&avatar()), rect(-38.0, 0.0, 96.0, 34.4));
        // The frame of a label is the tight of its shape.
        close_rect(frame(&bar()), rect(0.0, 0.0, 452.0, 44.0));
    }

    // ------------------------------------------------------------ move

    #[test]
    fn a_move_keeps_the_size_and_stops_at_each_edge() {
        let shape = bar();
        let start = default_box(&shape);
        let width = resolve(&shape).w;
        let height = resolve(&shape).h;
        // Far right and down: the right and bottom edges land on the edges of the shape.
        let moved_box = moved(&shape, start, pt(500.0, 500.0));
        close_rect(
            resolve_stored(&shape, moved_box),
            rect(52.0, 4.0, width, height),
        );
        // Far left and up: the top left corner lands on the corner of the shape.
        let moved_box = moved(&shape, start, pt(-500.0, -500.0));
        close_rect(
            resolve_stored(&shape, moved_box),
            rect(0.0, 0.0, width, height),
        );
        // A small move keeps the size exactly.
        let moved_box = moved(&shape, start, pt(10.0, -1.0));
        close_rect(
            resolve_stored(&shape, moved_box),
            rect(14.0, 1.0, width, height),
        );
    }

    // ------------------------------------------------------------ resize

    #[test]
    fn a_resize_stops_at_the_minimum_of_the_box() {
        let shape = bar();
        let start = default_box(&shape);
        // The right handle far to the left: the width stops at 24 units, the left edge stays.
        let narrowed = resized(&shape, start, Handle::R, pt(-1000.0, 0.0));
        let r = resolve_stored(&shape, narrowed);
        close(r.w, MIN_W);
        close(r.x, 4.0);
        // The bottom handle far up: one line of the smallest font.
        let flattened = resized(&shape, start, Handle::B, pt(0.0, -1000.0));
        let r = resolve_stored(&shape, flattened);
        close(r.h, line(&shape));
        close(r.y, 2.0);
        assert!((line(&shape) - 10.4).abs() < 1e-9);
    }

    #[test]
    fn a_resize_stops_at_the_edge_of_the_frame() {
        let shape = shape_of("crewPlatform", 452.0, 44.0);
        let start = default_box(&shape);
        let r = resolve_stored(
            &shape,
            resized(&shape, start, Handle::Br, pt(1000.0, 1000.0)),
        );
        close_rect(r, rect(4.0, 2.0, 448.0, 42.0));
    }

    #[test]
    fn a_resize_never_flips() {
        let shape = bar();
        let start = default_box(&shape);
        // The left handle past the right edge: the tight stops at the minimum width, the right edge
        // staying where it was.
        let right = resolve(&shape).x + resolve(&shape).w;
        let r = resolve_stored(&shape, resized(&shape, start, Handle::L, pt(1000.0, 0.0)));
        close(r.w, MIN_W);
        close(r.x + r.w, right);
        // The top handle past the bottom edge: the tight stops at one line, the bottom edge staying.
        let bottom = resolve(&shape).y + resolve(&shape).h;
        let r = resolve_stored(&shape, resized(&shape, start, Handle::T, pt(0.0, 1000.0)));
        close(r.h, line(&shape));
        close(r.y + r.h, bottom);
    }

    #[test]
    fn shift_and_alt_change_nothing() {
        let shape = bar();
        let start = default_box(&shape);
        let plain = resized(&shape, start, Handle::Br, pt(20.0, 6.0));
        for (shift, alt) in [(true, false), (false, true), (true, true)] {
            let with = resized_with(&shape, start, Handle::Br, pt(20.0, 6.0), shift, alt);
            assert_eq!(with, plain, "shift {shift}, alt {alt}");
        }
    }

    #[test]
    fn an_avatar_box_resizes_in_width_only() {
        let shape = avatar();
        // A name tight narrowed by the user first: the default already fills the width of the frame.
        let start = Stored {
            x: -38.0,
            y: 24.0,
            w: 40.0,
            h: 10.4,
        };
        let r = resolve_stored(&shape, resized(&shape, start, Handle::Br, pt(30.0, 30.0)));
        close(r.w, 70.0);
        close(r.h, 10.4);
        close(r.x, -38.0);
        close(r.y, 24.0);
    }

    // ------------------------------------------------------------ the stored unit

    #[test]
    fn resolve_and_store_are_inverse() {
        for shape in [bar(), base(), avatar()] {
            for r in [
                rect(10.0, 12.0, 100.0, 30.0),
                rect(0.0, 0.0, 24.0, line(&shape)),
            ] {
                let r = clamp(&shape, r);
                let stored = store(&shape, r);
                close_rect(resolve_stored(&shape, stored), r);
            }
        }
    }
}
