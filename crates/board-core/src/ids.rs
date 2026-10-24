//! Issuing of shape ids from the counter stored in the document (foundations, design D3).
//!
//! Ids come from the document and from nothing else, so the same document and the same inputs
//! always give the same ids; a counter that only goes up means an id is never reused.

use board_model::{Document, KindId, ShapeId};

/// Issues the next id for a shape of `kind`: `"{kind}-{n}"` with `n` taken from the counter,
/// which is then incremented, repeated until no shape of the document holds that id.
pub fn issue_id(doc: &mut Document, kind: &KindId) -> ShapeId {
    loop {
        let candidate = ShapeId(format!("{}-{}", kind.as_str(), doc.next_id));
        doc.next_id += 1;
        if doc.find(&candidate).is_none() {
            return candidate;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use board_model::Shape;

    fn shape(id: &str) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new("base"),
            parent: None,
            x: 0.0,
            y: 0.0,
            w: 10.0,
            h: 10.0,
            rotation: 0.0,
            text: None,
            avatar: None,
            fill: None,
            text_fit: false,
        }
    }

    #[test]
    fn the_counter_starts_at_zero() {
        assert_eq!(Document::default().next_id, 0);
    }

    #[test]
    fn an_id_is_the_kind_and_the_counter() {
        let mut doc = Document::default();
        assert_eq!(
            issue_id(&mut doc, &KindId::new("base")),
            ShapeId::new("base-0")
        );
        assert_eq!(doc.next_id, 1);
    }

    #[test]
    fn the_counter_is_shared_by_every_kind() {
        let mut doc = Document::default();
        issue_id(&mut doc, &KindId::new("base"));
        assert_eq!(
            issue_id(&mut doc, &KindId::new("crewBar")),
            ShapeId::new("crewBar-1")
        );
    }

    #[test]
    fn an_id_used_by_a_loaded_shape_is_skipped() {
        let mut doc = Document {
            shapes: vec![shape("base-1"), shape("base-2")],
            next_id: 1,
            ..Document::default()
        };
        assert_eq!(
            issue_id(&mut doc, &KindId::new("base")),
            ShapeId::new("base-3")
        );
        assert_eq!(doc.next_id, 4);
    }

    #[test]
    fn the_counter_is_never_decremented() {
        let mut doc = Document::default();
        let first = issue_id(&mut doc, &KindId::new("base"));
        doc.shapes.push(shape(&first.0));
        doc.shapes.clear();
        let second = issue_id(&mut doc, &KindId::new("base"));
        assert_ne!(first, second);
        assert_eq!(doc.next_id, 2);
    }

    #[test]
    fn the_same_inputs_give_the_same_ids() {
        let run = || {
            let mut doc = Document::default();
            (0..5)
                .map(|i| {
                    issue_id(
                        &mut doc,
                        &KindId::new(if i % 2 == 0 { "base" } else { "turf" }),
                    )
                })
                .collect::<Vec<_>>()
        };
        assert_eq!(run(), run());
    }
}
