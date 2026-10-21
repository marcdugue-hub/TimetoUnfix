//! What the core returns after each input: only what the page must redraw (design D2).

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use board_model::{KindId, Shape, ShapeId};

/// The camera: `screen = (document - (x, y)) * zoom`.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Camera {
    pub x: f64,
    pub y: f64,
    pub zoom: f64,
}

impl Default for Camera {
    fn default() -> Self {
        Self {
            x: 0.0,
            y: 0.0,
            zoom: 1.0,
        }
    }
}

/// Outline of a selected shape, in document coordinates.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Outline {
    pub id: ShapeId,
    pub kind: KindId,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub rotation: f64,
}

#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Delta {
    /// The page forgets every drawn shape before applying `changed` (a document was seeded).
    pub reset: bool,
    /// Shapes added or modified since the previous delta.
    pub changed: Vec<Shape>,
    /// Ids drawn before that no longer exist.
    pub removed: Vec<ShapeId>,
    /// Paint order, back to front, present only when it changed.
    pub order: Option<Vec<ShapeId>>,
    pub selection: Vec<Outline>,
    pub camera: Camera,
    pub can_undo: bool,
    pub can_redo: bool,
    pub non_overlap: bool,
    /// The member resize rule, independent of `non_overlap`.
    pub member_non_overlap: bool,
    /// The kind of the armed creation tool, if any, so that the page marks the pressed button.
    pub tool: Option<String>,
    /// The page draws the eight resize handles around the selected shape: it is the only selected
    /// shape, its kind can be resized, and nothing is being dragged.
    pub handles: bool,
    /// The shape open for editing, so that the page mounts the text editor over it.
    pub editing: Option<ShapeId>,
    /// The shape under a resize that has started, so that the page can measure its text at the
    /// new width and hand the measure back (`Input::TextMeasured`).
    pub resizing: Option<ShapeId>,
    /// A drag of the selection is running, so that the page hides what it shows next to the selected
    /// shape (the toolbar of an avatar) until the drop.
    pub dragging: bool,
    /// The shapes whose drawn text the page must measure and report (`Input::TextExtent`): a kind
    /// that draws its text outside its box, whose text is new. Each shape is listed once per
    /// change of its text.
    pub measure: Vec<ShapeId>,
}
