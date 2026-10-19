//! Headless core of the unFIX board (decision 0010, option B).
//!
//! Pure Rust with no web dependency, so that every behavior is testable with `cargo test`.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

/// A point in document coordinates. Task 1.4 probe of the type generation tool.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct ProbePoint {
    pub x: f64,
    pub y: f64,
}
