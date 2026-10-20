//! Raw input as the page forwards it, unchanged (design D2). The core decides everything.
//!
//! Timestamps are data: the core never reads a clock, so a recorded log replays identically.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

/// Modifier keys at the time of the event. `accel` is Cmd on macOS and Ctrl elsewhere, decided
/// by the host from its platform.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase", default)]
pub struct Mods {
    pub shift: bool,
    pub alt: bool,
    pub ctrl: bool,
    pub meta: bool,
    pub accel: bool,
}

/// One input event. Pointer coordinates are in screen pixels relative to the board.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Input {
    #[serde(rename_all = "camelCase")]
    PointerDown {
        x: f64,
        y: f64,
        button: u8,
        mods: Mods,
        t: f64,
    },
    #[serde(rename_all = "camelCase")]
    PointerMove { x: f64, y: f64, mods: Mods, t: f64 },
    #[serde(rename_all = "camelCase")]
    PointerUp {
        x: f64,
        y: f64,
        button: u8,
        mods: Mods,
        t: f64,
    },
    #[serde(rename_all = "camelCase")]
    Wheel {
        x: f64,
        y: f64,
        dx: f64,
        dy: f64,
        mods: Mods,
        t: f64,
    },
    #[serde(rename_all = "camelCase")]
    KeyDown { key: String, mods: Mods, t: f64 },
    #[serde(rename_all = "camelCase")]
    KeyUp { key: String, mods: Mods, t: f64 },
    /// The in-page switch of the Base non-overlap rule. It travels in the log so that replay
    /// reproduces it; it is a document setting, never an undo step.
    #[serde(rename_all = "camelCase")]
    SetNonOverlap { enabled: bool, t: f64 },
    /// The in-page switch of the member resize rule (a resized Crew or Forum stops at another
    /// Base). Independent of `SetNonOverlap`; like it, a document setting and never an undo step.
    #[serde(rename_all = "camelCase")]
    SetMemberNonOverlap { enabled: bool, t: f64 },
    /// Arms the creation tool for a kind, or disarms it with `None`. Session state like the
    /// selection: it travels in the log so that replay reproduces it, and is never an undo step.
    #[serde(rename_all = "camelCase")]
    SetTool { kind: Option<String>, t: f64 },
    /// The page measured the text of a shape: at `width` it needs `min_height` at the smallest
    /// font size. The layout is the one thing the core cannot compute (it depends on the fonts of
    /// the machine), so it arrives as data, and a recorded session replays with no layout engine
    /// (rich-post-it, design D4).
    #[serde(rename_all = "camelCase")]
    TextMeasured {
        id: String,
        width: f64,
        min_height: f64,
        t: f64,
    },
    /// The edit session of the page ends: this is the text of the shape open for editing, as the
    /// page's editor wrote it, and `min_height` the height it needs at the smallest font size at
    /// the width of the shape. The core stores the canonical text, grows the height if needed and
    /// records one history entry (rich-post-it, design D3).
    #[serde(rename_all = "camelCase")]
    CommitText {
        text: String,
        min_height: f64,
        t: f64,
    },
}
