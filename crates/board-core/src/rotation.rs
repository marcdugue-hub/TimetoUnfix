//! The pure arithmetic of a rotation (spec `rotation`, design D1, D2 and D4): the angle of a
//! shape in `[0, 360)` degrees, clockwise on the screen, the box turned about its centre, the
//! angle of a pointer around a centre and the place of the rotation handle. No document, no
//! clock, no random source: the gesture and the delta are the only callers.

use board_model::{Shape, definition};

use crate::geometry::{Pt, pt};

/// Screen pixels between the bottom-left corner of the shape and the centre of the rotation
/// handle, along the outward diagonal of the corner (design D12).
pub const HANDLE_DISTANCE: f64 = 12.0;
/// Screen pixels around the centre of the rotation handle that start a rotation.
pub const HANDLE_HIT: f64 = 9.0;
/// Degrees of one step of Shift.
pub const SNAP_STEP: f64 = 15.0;

const DEGREES: f64 = 180.0 / std::f64::consts::PI;

/// The angle in `[0, 360)` degrees, or `None` when it is a full turn (a shape that is upright).
pub fn normalized(degrees: f64) -> Option<f64> {
    if !degrees.is_finite() {
        return None;
    }
    let mut angle = degrees % 360.0;
    if angle < 0.0 {
        angle += 360.0;
    }
    if angle >= 360.0 {
        angle -= 360.0;
    }
    // `-0.0 == 0.0`, so an exact turn reads as upright.
    (angle != 0.0).then_some(angle)
}

/// The radians of an angle in degrees, clockwise on the screen (y pointing down).
pub fn radians(degrees: f64) -> f64 {
    degrees / DEGREES
}

/// The radians the geometry of a shape turns by: its angle for a kind that rotates, 0 for every
/// other kind, whose stored angle is kept as written and never drawn (design D1).
pub fn shape_radians(shape: &Shape) -> f64 {
    if definition(&shape.kind).is_none_or(|d| !d.rotatable) {
        return 0.0;
    }
    radians(shape.angle.unwrap_or(0.0))
}

/// The angle of a shape in degrees, 0 for a kind that does not rotate: what a delta shows.
pub fn shape_angle(shape: &Shape) -> f64 {
    if definition(&shape.kind).is_none_or(|d| !d.rotatable) {
        return 0.0;
    }
    normalized(shape.angle.unwrap_or(0.0)).unwrap_or(0.0)
}

/// The world centre of the drawn box of a shape: the point a rotation keeps fixed.
pub fn centre(shape: &Shape) -> Pt {
    let t = shape_radians(shape);
    let (sin, cos) = (libm::sin(t), libm::cos(t));
    let (hw, hh) = (shape.w / 2.0, shape.h / 2.0);
    pt(shape.x + hw * cos - hh * sin, shape.y + hw * sin + hh * cos)
}

/// The origin of a box of `w` by `h` turned by `angle` about the point `centre`.
pub fn origin_about(centre: Pt, w: f64, h: f64, angle: f64) -> Pt {
    let t = radians(angle);
    let (sin, cos) = (libm::sin(t), libm::cos(t));
    let (hw, hh) = (w / 2.0, h / 2.0);
    pt(
        centre.x - (hw * cos - hh * sin),
        centre.y - (hw * sin + hh * cos),
    )
}

/// The origin `(x, y)` a shape takes when it turns to `angle`, its centre staying where it was.
pub fn turned(shape: &Shape, angle: f64) -> (f64, f64) {
    let p = origin_about(centre(shape), shape.w, shape.h, angle);
    (p.x, p.y)
}

/// The angle of `p` around `centre`, in degrees, clockwise on the screen.
pub fn angle_of(centre: Pt, p: Pt) -> f64 {
    libm::atan2(p.y - centre.y, p.x - centre.x) * DEGREES
}

/// The angle snapped to the nearest multiple of 15 degrees, in `[0, 360)`.
pub fn snapped(degrees: f64) -> f64 {
    normalized((degrees / SNAP_STEP).round() * SNAP_STEP).unwrap_or(0.0)
}

/// The centre of the rotation handle of a shape, in document coordinates: 12 screen pixels
/// outside its bottom-left corner, on the outward diagonal of that corner in its own frame.
pub fn handle_point(shape: &Shape, zoom: f64) -> Pt {
    let t = shape_radians(shape);
    let (sin, cos) = (libm::sin(t), libm::cos(t));
    // The bottom-left corner of the box in the shape's own frame, in the world.
    let corner = pt(shape.x - shape.h * sin, shape.y + shape.h * cos);
    // 12 screen pixels is 12 / zoom document units; the outward diagonal of the corner is
    // (-1, 1) / sqrt(2) in the frame of the shape, turned with it.
    let d = HANDLE_DISTANCE / zoom / std::f64::consts::SQRT_2;
    pt(corner.x + d * (-cos - sin), corner.y + d * (cos - sin))
}

/// True when `p`, a document point, is within 9 screen pixels of the centre of the handle.
pub fn hit(shape: &Shape, p: Pt, zoom: f64) -> bool {
    let h = handle_point(shape, zoom);
    let (dx, dy) = (p.x - h.x, p.y - h.y);
    dx * dx + dy * dy <= (HANDLE_HIT / zoom) * (HANDLE_HIT / zoom)
}

#[cfg(test)]
mod tests {
    use super::*;
    use board_model::{KindId, ShapeId};

    fn shape_at(kind: &str, b: (f64, f64, f64, f64), angle: Option<f64>) -> Shape {
        Shape {
            id: ShapeId::new("s"),
            kind: KindId::new(kind),
            parent: None,
            x: b.0,
            y: b.1,
            w: b.2,
            h: b.3,
            angle,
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

    #[test]
    fn the_angle_is_normalized_into_one_turn() {
        assert_eq!(normalized(0.0), None);
        assert_eq!(normalized(360.0), None);
        assert_eq!(normalized(-0.0), None);
        assert_eq!(normalized(-30.0), Some(330.0));
        assert_eq!(normalized(370.0), Some(10.0));
        assert_eq!(normalized(-720.0), None);
        assert_eq!(normalized(45.0), Some(45.0));
    }

    #[test]
    fn a_rotation_keeps_the_centre() {
        let s = shape_at("postIt", (100.0, 100.0, 200.0, 200.0), None);
        assert_eq!(centre(&s), pt(200.0, 200.0));
        // A quarter turn about the centre keeps the centre and puts the origin at (300, 100):
        // from (300, 100), R(90) of the local centre (100, 100) is (-100, 100) again.
        let (x, y) = turned(&s, 90.0);
        close(x, 300.0);
        close(y, 100.0);
        let turned_shape = shape_at("postIt", (x, y, 200.0, 200.0), Some(90.0));
        close(centre(&turned_shape).x, 200.0);
        close(centre(&turned_shape).y, 200.0);
        // A turn back to 0 gives the box back exactly.
        let (x, y) = turned(&turned_shape, 0.0);
        close(x, 100.0);
        close(y, 100.0);
    }

    #[test]
    fn the_pointer_angle_turns_clockwise() {
        let c = pt(100.0, 100.0);
        // Under and right of the centre: the pointer has turned clockwise, so the angle is positive.
        close(angle_of(c, pt(200.0, 200.0)), 45.0);
        close(angle_of(c, pt(200.0, 100.0)), 0.0);
        // Above it: counter-clockwise.
        close(angle_of(c, pt(100.0, 0.0)), -90.0);
        // Left: a half turn.
        close(angle_of(c, pt(0.0, 100.0)).abs(), 180.0);
    }

    #[test]
    fn shift_snaps_to_fifteen_degrees() {
        close(snapped(37.0), 30.0);
        close(snapped(38.0), 45.0);
        close(snapped(7.0), 0.0);
        close(snapped(353.0), 0.0);
        close(snapped(97.0), 90.0);
        close(snapped(-7.0), 0.0);
    }

    #[test]
    fn the_handle_sits_twelve_pixels_outside_the_corner() {
        // Upright: the bottom-left corner is (100, 300) and the handle is on its outward diagonal.
        let s = shape_at("postIt", (100.0, 100.0, 200.0, 200.0), None);
        let h = handle_point(&s, 1.0);
        let corner = pt(100.0, 300.0);
        let d = ((h.x - corner.x).powi(2) + (h.y - corner.y).powi(2)).sqrt();
        close(d, HANDLE_DISTANCE);
        close(h.x, 100.0 - HANDLE_DISTANCE / std::f64::consts::SQRT_2);
        close(h.y, 300.0 + HANDLE_DISTANCE / std::f64::consts::SQRT_2);
        assert!(h.x < corner.x && h.y > corner.y);
        // At 90 degrees the corner followed the turn: it is now the bottom-left corner of the
        // turned outline, not the corner of the upright box.
        let turned_shape = shape_at("postIt", (300.0, 100.0, 200.0, 200.0), Some(90.0));
        let h = handle_point(&turned_shape, 1.0);
        let corner = pt(300.0 - 200.0, 100.0 - 0.0);
        close(
            ((h.x - corner.x).powi(2) + (h.y - corner.y).powi(2)).sqrt(),
            HANDLE_DISTANCE,
        );
        // The diagonal turned with the shape: the orientation of the segment is 90 degrees more.
        let upright = handle_point(&s, 1.0);
        let turned_by = angle_of(corner, h) - (angle_of(pt(100.0, 300.0), upright) + 90.0);
        assert_eq!(normalized(turned_by), None, "a quarter turn: {turned_by}");
        // The size in screen pixels does not follow the zoom: at 200 % the centre is 12 screen
        // pixels from the corner, six document units.
        let h = handle_point(&s, 2.0);
        close(
            ((h.x - 100.0).powi(2) + (h.y - 300.0).powi(2)).sqrt(),
            HANDLE_DISTANCE / 2.0,
        );
    }

    #[test]
    fn the_handle_is_hit_within_nine_pixels() {
        let s = shape_at("postIt", (100.0, 100.0, 200.0, 200.0), None);
        let h = handle_point(&s, 1.0);
        assert!(hit(&s, pt(h.x + 8.0, h.y), 1.0));
        assert!(hit(&s, pt(h.x + 9.0, h.y), 1.0));
        assert!(!hit(&s, pt(h.x + 10.0, h.y), 1.0));
        // At 200 % nine screen pixels are 4.5 document units around the handle of that zoom.
        let h = handle_point(&s, 2.0);
        assert!(hit(&s, pt(h.x + 4.0, h.y), 2.0));
        assert!(!hit(&s, pt(h.x + 5.0, h.y), 2.0));
    }

    #[test]
    fn a_kind_that_does_not_rotate_is_turned_by_nothing() {
        let crew = shape_at("crewBar", (100.0, 100.0, 200.0, 40.0), Some(30.0));
        assert_eq!(shape_radians(&crew), 0.0);
        let note = shape_at("postIt", (100.0, 100.0, 200.0, 40.0), Some(30.0));
        close(shape_radians(&note), radians(30.0));
    }
}
