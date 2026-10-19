//! WebAssembly binding of `board-core`.

use board_core::ProbePoint;
use tsify::{Ts, Tsify};
use wasm_bindgen::prelude::*;

/// Smoke-test export: proves the package loads and a call crosses the boundary.
#[wasm_bindgen]
pub fn probe_add(a: i32, b: i32) -> i32 {
    a + b
}

/// Type generation probe: a struct defined in the core crosses the boundary, typed in TypeScript.
#[wasm_bindgen]
pub fn probe_translate(p: Ts<ProbePoint>, dx: f64, dy: f64) -> Result<Ts<ProbePoint>, JsError> {
    let p = p.to_rust()?;
    Ok(ProbePoint {
        x: p.x + dx,
        y: p.y + dy,
    }
    .into_ts()?)
}
