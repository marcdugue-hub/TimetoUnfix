//! Membership of shapes in a Base. It interprets the data of the model, so it lives in the
//! behavior layer and not in `board-model` (foundations, design D1).

use board_model::{Document, Role, Shape, ShapeId, definition};

/// Members of a Base, in paint order.
pub fn members_of<'a>(
    doc: &'a Document,
    base: &'a ShapeId,
) -> impl Iterator<Item = &'a Shape> + 'a {
    doc.shapes
        .iter()
        .filter(move |s| s.parent.as_ref() == Some(base))
}

/// The role of a shape, from its definition. A kind with no definition is a data error that the
/// entry points refuse; it is treated as free here so that the rules never panic.
pub fn role_of(shape: &Shape) -> Role {
    definition(&shape.kind).map_or(Role::Free, |d| d.role)
}

/// The Base a shape belongs to: itself when it is a container, its parent when it is a member,
/// none when it is free.
pub fn owner_of(shape: &Shape) -> Option<ShapeId> {
    match role_of(shape) {
        Role::Container => Some(shape.id.clone()),
        Role::Member => shape.parent.clone(),
        Role::Free => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use board_model::{KindId, Settings};

    fn shape(id: &str, kind: &str, parent: Option<&str>) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new(kind),
            parent: parent.map(ShapeId::new),
            x: 0.0,
            y: 0.0,
            w: 10.0,
            h: 10.0,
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

    #[test]
    fn members_and_owner() {
        let doc = Document {
            shapes: vec![
                shape("a", "base", None),
                shape("m1", "crewBar", Some("a")),
                shape("m2", "crewBar", Some("b")),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        let a = ShapeId::new("a");
        let members: Vec<&str> = members_of(&doc, &a).map(|s| s.id.0.as_str()).collect();
        assert_eq!(members, ["m1"]);
        assert_eq!(owner_of(doc.find(&a).unwrap()), Some(a.clone()));
        assert_eq!(owner_of(doc.find(&ShapeId::new("m1")).unwrap()), Some(a));
    }
}
