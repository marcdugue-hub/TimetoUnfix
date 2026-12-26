//! Headless core of TimeToUnfix (decision 0010, option B).
//!
//! Pure Rust with no web dependency, so that every behavior is testable with `cargo test`.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

pub mod brush;
pub mod commands;
pub mod compose;
pub mod connectors;
pub mod delta;
pub mod document_colors;
pub mod drawing;
pub mod editor;
pub mod geometry;
pub mod grid;
pub mod groups;
pub mod guides;
pub mod history;
pub mod ids;
pub mod input;
pub mod legend;
pub mod markdown;
pub mod membership;
pub mod pages;
pub mod patch;
pub mod placement;
pub mod resize;
pub mod richtext;
pub mod rotation;
pub mod stacking;
pub mod template;
pub mod text_family;
pub mod textbox;

pub use board_model::{
    Anchor, AssetRef, Avatar, ColorRefs, Connector, Definitions, Document, DocumentColor,
    DocumentProperties, End, ExportFormat, ExportSettings, Fragment, FrameRatio, Group, GroupId,
    Head, HitArea, KindId, Knot, ManualPath, Patch, PatchOp, Primitive, Role, Route, Settings,
    Shape, ShapeDef, ShapeId, TextBox, definition,
};
pub use delta::{
    Brush, Camera, Composition, ConnectionHandle, Delta, GroupOutline, MenuTarget, Outline,
    PageInfo, PathControl, PathHandles, PathKnot, SlideInfo,
};
pub use editor::Editor;
pub use editor::lock::LockState;
pub use geometry::Pt;
pub use input::{
    ComposeCommand, ConnectorStyleChange, ImageItem, Input, Mods, StackCommand, StyleChange,
    TextMin, TextSizeChange,
};
pub use legend::LegendRow;
pub use richtext::RichText;

/// Undo and redo availability for the test hook: the counts of recorded steps.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct HistoryCounts {
    pub undo: usize,
    pub redo: usize,
}
