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

// ------------------------------------------------------------- the command and its undo step

mod command {
    use super::common::*;
    use board_core::{Editor, Input, Mods};
    use board_model::Avatar;
    use board_model::VerticalAlign::{self, Bottom, Middle, Top};

    /// A Turf, a Post-it, a free text, an avatar, a marker and a Base holding a Governance Crew.
    fn world() -> Editor {
        let mut person = shape("V", "avatar", None, (800.0, 500.0, 40.0, 40.0));
        person.avatar = Some(Avatar {
            face: "grinning-face".to_owned(),
            lead: false,
        });
        let mut turf = shape("T", "turfTeamOfTeams", None, (100.0, 100.0, 594.0, 112.0));
        turf.text = Some("Field".to_owned());
        let mut crew = shape(
            "M",
            "crewGovernance",
            Some("A"),
            (1050.0, 200.0, 303.0, 44.0),
        );
        crew.text = Some("**Ops**".to_owned());
        crew.font = Some("lora".to_owned());
        crew.text_color = Some("#236e44".to_owned());
        editor_free(vec![
            turf,
            shape("P", "postIt", None, (800.0, 100.0, 120.0, 120.0)),
            shape("X", "text", None, (800.0, 300.0, 200.0, 20.8)),
            person,
            shape("K", "baseStronglyAligned", None, (100.0, 600.0, 64.0, 64.0)),
            shape(
                "A",
                "baseStronglyAligned",
                None,
                (1000.0, 100.0, 416.0, 400.0),
            ),
            crew,
        ])
    }

    fn select(e: &mut Editor, id: &str) {
        let (x, y) = center(e, id);
        click(e, x, y);
        assert_eq!(sel(e), [id]);
    }

    fn choose(e: &mut Editor, value: VerticalAlign) {
        e.handle(Input::SetVerticalAlign { value, t: 0.0 });
    }

    fn undo(e: &mut Editor) {
        key(e, "z", accel());
    }

    fn redo(e: &mut Editor) {
        key(
            e,
            "z",
            Mods {
                shift: true,
                ..accel()
            },
        );
    }

    fn order(e: &Editor) -> Vec<String> {
        ids(e)
    }

    /// Changing the vertical alignment is one undo step › Undo gives back the previous alignment
    /// and › Redo gives back the new alignment.
    #[test]
    fn a_choice_is_one_step_that_undo_and_redo_give_back() {
        let mut e = world();
        select(&mut e, "T");
        let steps = e.undo_count();
        choose(&mut e, Bottom);
        assert_eq!(get(&e, "T").vertical_align, Some(Bottom));
        assert_eq!(e.undo_count(), steps + 1);
        undo(&mut e);
        assert_eq!(get(&e, "T").vertical_align, None);
        redo(&mut e);
        assert_eq!(get(&e, "T").vertical_align, Some(Bottom));
    }

    /// … › One click is one step among several choices.
    #[test]
    fn two_choices_are_two_steps() {
        let mut e = world();
        select(&mut e, "T");
        choose(&mut e, Middle);
        choose(&mut e, Bottom);
        undo(&mut e);
        assert_eq!(get(&e, "T").vertical_align, Some(Middle));
        undo(&mut e);
        assert_eq!(get(&e, "T").vertical_align, None);
    }

    /// The vertical alignment belongs to the shape › Choosing the default removes the choice.
    #[test]
    fn choosing_the_default_removes_the_choice() {
        let mut e = world();
        select(&mut e, "T");
        choose(&mut e, Bottom);
        choose(&mut e, Top);
        assert_eq!(get(&e, "T").vertical_align, None);
        undo(&mut e);
        assert_eq!(get(&e, "T").vertical_align, Some(Bottom));
    }

    /// … › The current alignment changes nothing / is no step, and keeps the redo stack.
    #[test]
    fn the_current_alignment_is_no_step_and_keeps_the_redo_stack() {
        let mut e = world();
        select(&mut e, "T");
        choose(&mut e, Bottom);
        let steps = e.undo_count();
        let document = e.document().clone();
        choose(&mut e, Bottom);
        assert_eq!(e.undo_count(), steps);
        assert_eq!(e.document(), &document);
        // A press on the top button with no alignment is no step either, and keeps the redo stack.
        undo(&mut e);
        assert_eq!(e.redo_count(), 1);
        choose(&mut e, Top);
        assert_eq!(e.redo_count(), 1);
        assert_eq!(e.undo_count(), steps - 1);
        redo(&mut e);
        assert_eq!(get(&e, "T").vertical_align, Some(Bottom));
    }

    /// … › Undo of an alignment keeps the other fields and the paint order; the alignment keeps
    /// the other fields of the shape.
    #[test]
    fn the_alignment_keeps_the_other_fields_and_the_paint_order() {
        let mut e = world();
        select(&mut e, "M");
        let before = get(&e, "M").clone();
        let paint = order(&e);
        choose(&mut e, Middle);
        let mut expected = before.clone();
        expected.vertical_align = Some(Middle);
        assert_eq!(get(&e, "M"), &expected);
        assert_eq!(order(&e), paint);
        assert_eq!(
            get(&e, "M").text.as_deref(),
            Some("**Ops**"),
            "not in the text"
        );
        undo(&mut e);
        assert_eq!(get(&e, "M"), &before);
        assert_eq!(order(&e), paint);
        assert_eq!(get(&e, "M").parent, before.parent);
    }

    /// … › A choice on a kind that offers none has no effect (Post-it, free text, avatar, marker),
    /// and two selected shapes or a gesture in progress change nothing.
    #[test]
    fn a_kind_that_offers_none_refuses_the_choice_with_no_step() {
        for id in ["P", "X", "V", "K"] {
            let mut e = world();
            select(&mut e, id);
            let document = e.document().clone();
            let steps = e.undo_count();
            choose(&mut e, Bottom);
            assert_eq!(e.document(), &document, "{id}");
            assert_eq!(e.undo_count(), steps, "{id}");
        }
        let mut e = world();
        select(&mut e, "T");
        shift_click(&mut e, 900.0, 160.0);
        assert_eq!(sel(&e).len(), 2);
        choose(&mut e, Bottom);
        assert!(
            e.document()
                .shapes
                .iter()
                .all(|s| s.vertical_align.is_none())
        );
        // A gesture in progress (the press on the shape is still held).
        let mut e = world();
        select(&mut e, "T");
        down(&mut e, 150.0, 150.0);
        choose(&mut e, Bottom);
        assert_eq!(get(&e, "T").vertical_align, None);
    }

    /// … › An alignment during an edit session is its own step: the choice is accepted while the
    /// text is open and the session stays open.
    #[test]
    fn a_choice_is_accepted_while_the_text_is_open() {
        let mut e = world();
        select(&mut e, "T");
        key(&mut e, "enter", mods());
        assert_eq!(e.full_delta().editing.map(|id| id.0), Some("T".to_owned()));
        choose(&mut e, Bottom);
        assert_eq!(get(&e, "T").vertical_align, Some(Bottom));
        assert_eq!(e.undo_count(), 1);
        assert_eq!(e.full_delta().editing.map(|id| id.0), Some("T".to_owned()));
    }

    /// … › An alignment change is separate from a font change.
    #[test]
    fn a_font_and_an_alignment_are_separate_steps() {
        let mut e = world();
        select(&mut e, "T");
        e.handle(Input::SetFont {
            font: Some("caveat".to_owned()),
            min_height: 0.0,
            t: 0.0,
        });
        choose(&mut e, Bottom);
        undo(&mut e);
        assert_eq!(get(&e, "T").vertical_align, None);
        assert_eq!(get(&e, "T").font.as_deref(), Some("caveat"));
        undo(&mut e);
        assert_eq!(get(&e, "T").font, None);
    }
}
