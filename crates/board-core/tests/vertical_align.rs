//! `shape-definitions` and `text-style`: the vertical alignment of a label, decided by the
//! definition of the kind and never by its key (change `text-vertical-align`, design D1, D2).

mod common;

use board_core::textbox::{
    effective_vertical_align, effective_vertical_align_for, offers_vertical_align,
    vertical_align_after,
};
use board_model::VerticalAlign::{Bottom, Middle, Top};
use board_model::{TextSpec, definition};
use common::shape;

/// A text specification that opts in with the default Middle, built by hand: a test table that
/// holds a new kind cannot be swapped into the definitions, so the pure functions that read a
/// specification are driven with it.
fn middle_by_default() -> TextSpec {
    let mut spec = definition(&board_model::KindId::new("turfTeamOfTeams"))
        .unwrap()
        .text
        .unwrap();
    spec.vertical_align = Some(Middle);
    spec
}

fn offering_none() -> TextSpec {
    let mut spec = middle_by_default();
    spec.vertical_align = None;
    spec
}

/// A definition says whether the text of a kind offers a vertical alignment › A kind opts in by
/// its row alone.
#[test]
fn a_kind_opts_in_by_its_row_alone() {
    let spec = middle_by_default();
    assert_eq!(offers_vertical_align(&spec), Some(Middle));
    // A shape with no choice takes the default of the row.
    assert_eq!(effective_vertical_align_for(&spec, None), Some(Middle));
    assert_eq!(
        effective_vertical_align_for(&spec, Some(Bottom)),
        Some(Bottom)
    );
    // The command accepts the three values: a value that differs from the default is written,
    // the default removes the choice (design D2).
    assert_eq!(vertical_align_after(&spec, None, Top), Some(Some(Top)));
    assert_eq!(
        vertical_align_after(&spec, None, Bottom),
        Some(Some(Bottom))
    );
    assert_eq!(
        vertical_align_after(&spec, Some(Bottom), Middle),
        Some(None)
    );
    // The value the shape already has is no change.
    assert_eq!(vertical_align_after(&spec, None, Middle), None);
    assert_eq!(vertical_align_after(&spec, Some(Top), Top), None);
}

/// … › A kind that carries no text offers none (the command refuses it).
#[test]
fn a_specification_that_offers_none_refuses_the_command() {
    let spec = offering_none();
    assert_eq!(offers_vertical_align(&spec), None);
    assert_eq!(effective_vertical_align_for(&spec, Some(Bottom)), None);
    for value in [Top, Middle, Bottom] {
        assert_eq!(vertical_align_after(&spec, None, value), None);
    }
}

/// The effective alignment of a shape reads the definition of its kind.
#[test]
fn the_effective_alignment_of_a_shape_is_its_choice_or_the_default_of_its_kind() {
    let mut turf = shape("t", "turfTeamOfTeams", None, (0.0, 0.0, 594.0, 112.0));
    assert_eq!(effective_vertical_align(&turf), Some(Top));
    turf.vertical_align = Some(Bottom);
    assert_eq!(effective_vertical_align(&turf), Some(Bottom));
    // A kind that offers none ignores a choice recorded on the shape.
    let mut note = shape("p", "postIt", None, (0.0, 0.0, 200.0, 200.0));
    note.vertical_align = Some(Bottom);
    assert_eq!(effective_vertical_align(&note), None);
    // A Base drawn as a marker ignores its alignment and keeps it: its name is the text.
    let mut base = shape("b", "baseStronglyAligned", None, (0.0, 0.0, 64.0, 64.0));
    base.vertical_align = Some(Bottom);
    assert_eq!(effective_vertical_align(&base), None);
    base.w = 416.0;
    base.h = 400.0;
    assert_eq!(effective_vertical_align(&base), Some(Bottom));
}
