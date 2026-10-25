//! The geometry of the text box of a label and of the name of an avatar (spec `text-box`, design
//! D2 and D3): the default area of a kind, the frame a box may occupy, the conversion between the
//! stored unit and document units, and the clamp, move and resize. Pure arithmetic in `f64`; the
//! page draws and relays, and the fit stays in the page.

use board_model::{Shape, TextPlacement, TextSpec, definition};

use crate::geometry::Pt;
use crate::resize::{Handle, Limits, Rect, resized as resize_rect};

/// The smallest width a text box may have, in document units.
pub const MIN_W: f64 = 24.0;

/// The four numbers of a text box as the document stores them.
pub type Stored = board_model::TextBox;

/// The text part of a kind, when it carries text.
fn spec_of(shape: &Shape) -> Option<TextSpec> {
    definition(&shape.kind).and_then(|d| d.text)
}

/// True when the kind may carry a text box: it carries text and its text does not grow its shape
/// (a Post-it and a free text have no box of their own, design D1).
pub fn storable(shape: &Shape) -> bool {
    spec_of(shape).is_some_and(|spec| !spec.grow)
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
            let a = spec.area;
            Rect {
                x: a.left,
                y: a.top,
                w: (shape.w - a.left - a.right).max(0.0),
                h: (shape.h - a.top - a.bottom).max(0.0),
            }
        }
        TextPlacement::Below { gap, width } => Rect {
            x: (shape.w - width) / 2.0,
            y: shape.h + gap,
            w: width,
            h: spec.line_height * spec.max_font,
        },
    }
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
/// resolves to its area (design D1).
pub fn resolve(shape: &Shape) -> Rect {
    if !storable(shape) {
        return area_of(shape);
    }
    match shape.text_box {
        Some(stored) => resolve_stored(shape, stored),
        None => area_of(shape),
    }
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
    let limits = Limits { min_w, min_h };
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
            rotation: 0.0,
            text: None,
            avatar: None,
            fill: None,
            icon_fill: None,
            font: None,
            text_color: None,
            text_box: None,
            text_fit: false,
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
        definition(&shape.kind).and_then(|d| d.text).expect("text")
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
        }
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

    // ------------------------------------------------------------ the default box and the frame

    #[test]
    fn the_default_box_of_a_label_is_the_area_of_its_kind() {
        // An absent field resolves to the area of the kind, and the stored default is that area in
        // fractions of the shape: no shape carries a box until the user moves or resizes one.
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
        // The stored unit of an avatar is the document unit: the four numbers are the box.
        let stored = default_box(&shape);
        close(stored.x, -38.0);
        close(stored.y, 24.0);
        close(stored.w, 96.0);
        close(stored.h, 10.4);
        close_rect(resolve_stored(&shape, stored), resolve(&shape));
    }

    #[test]
    fn the_frame_of_an_avatar_is_the_union_of_the_disc_and_its_field() {
        // The disc is the box of the shape, the field is centered under it; the union of the two is
        // where the name may go.
        close_rect(frame(&avatar()), rect(-38.0, 0.0, 96.0, 34.4));
        // The frame of a label is the box of its shape.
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
        // The left handle past the right edge: the box stops at the minimum width, the right edge
        // staying where it was.
        let right = resolve(&shape).x + resolve(&shape).w;
        let r = resolve_stored(&shape, resized(&shape, start, Handle::L, pt(1000.0, 0.0)));
        close(r.w, MIN_W);
        close(r.x + r.w, right);
        // The top handle past the bottom edge: the box stops at one line, the bottom edge staying.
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
        // A name box narrowed by the user first: the default already fills the width of the frame.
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
