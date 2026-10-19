# Findings draft (core-spike)

Raw notes collected while applying the change; they feed `docs/decisions/0011`. Not a decision.

## Toolchain (task 1.1)

- Machine at the start: Homebrew `rust` 1.98.0 only (`aarch64-apple-darwin` sysroot, no `wasm32` standard library), no `rustup`, no `wasm-bindgen`, no `wasm-opt`.
- Installed with the owner's approval (2026-10-19): `brew install rustup wasm-bindgen binaryen`, then `rustup toolchain install 1.98.0 -c rustfmt -c clippy -t wasm32-unknown-unknown`. Versions: rustc/cargo/clippy 1.98.0, wasm-bindgen CLI 0.2.129, wasm-opt 133.
- `rustup` is keg-only in Homebrew (it conflicts with `rust`): the Homebrew `cargo` stays first in the owner's `PATH`, so `rust-toolchain.toml` is ignored by a bare `cargo`. Scripts go through `scripts/cargo.sh` and `scripts/build-core.sh`, which put rustup first. CI on Ubuntu will use rustup directly.

## Build (task 1.3)

- Cold release build of the two crates and `wasm-bindgen --target web`: about 9 to 12 s; incremental no-op: 0.06 s.
- A trivial package is 18.6 KB of WASM. Real size is measured in task 9.4.
- The generated JS package loads in Chromium and WebKit with a plain `init()` under Vite, no plugin.
- `npm run dev`, `build` and `typecheck` rebuild the package first (`pre*` scripts), because the TypeScript types are generated from Rust.

## Type generation (task 1.4)

- Tool: `tsify` 0.5.8 with the `js` feature, behind a `ts` feature of `board-core` so that native tests carry no web dependency. `ts-rs` was not tried.
- Friction 1: `#[tsify(into_wasm_abi, from_wasm_abi)]` is deprecated in 0.5.8 (it leaks memory when conversion fails). The supported route is the `Ts<T>` wrapper with `to_rust()` and `into_ts()` and `Result<_, JsError>` in the exported function: one more line per call, and it must be used in every exported signature.
- Friction 2: `board-core` needs `serde` plus a `cfg_attr` per type; the binding crate needs `tsify` as well as `wasm-bindgen` pinned with `=`.
- Result: the TypeScript interface `ProbePoint` is generated; `tsc` rejects `{ x: 1 }` for it (negative check). Nothing is written twice by hand.

## Test-first record (groups 3 to 7)

- Core logic (`cargo test`): every state-machine test was written against `todo!()` stubs and seen failing (40 red for the editor, 12 for the geometry, 8 for the history) before the implementation. Two exceptions, proved by mutation instead of a red phase: the data-only model tests and the determinism lint (a banned token injected into a source makes the lint fail; a wrong `members_of` makes the model test fail).
- Playwright scenarios (57 tests per engine, 114 runs): the core already implemented the behavior when the specs were written, so they passed on first run, except one failing test caused by a wrong analytic expectation of mine (leftmost point of an ellipse is at mid height). Each family was then shown able to fail by mutating the Rust or the page and rebuilding: rule never applied (20 of 68 runs fail), no drag threshold (4), huge hit margin (22), threshold counted in document units (2, after strengthening the zoom test with a 5 px case), undo applying the after state (16), Escape not restoring (8), zoom ignoring the pointer (4), no Ctrl+Y (2), inverted setting (4), drawing frozen after creation (4), a click on a shape recorded as an undo step (see below).
- Weakness found by this exercise: "3 px does not move at 200 %" did not distinguish a threshold in document units. Fixed by adding "5 px moves 2.5".

## Determinism and parity (task 8.3, risk C2)

- Two recorded real sessions (`stopped-drag`, 14 events; `full-session`, 79 events with a stopped drag, a canceled drag, pan, Ctrl+wheel zoom, shift-selection, the setting off, undo and redo) are committed in `crates/board-core/tests/fixtures/`. Each holds the starting document, the raw events and the end state.
- Result: native Rust, WASM in Chromium and WASM in WebKit end in exactly the same document, history counts, selection and camera (equality on `f64`, not within a tolerance), replaying the same events. That includes `exp` through `libm` (zoom), the ellipse polygons (`sin`, `cos`) and the 40-step bisections of the clamp.
- The one divergence found was in the test, not in the core: `serde_json` without `float_roundtrip` parsed one coordinate one ULP away from the correctly rounded value. With the feature, native equals the browser. Lesson for the real project: any fixture reader must use exact float parsing.
- The fixtures are sensitive: changing the ellipse resolution (96 to 97 segments) makes the native test and both browser projects fail.
- Two real sessions never end on the same bits across engines, because the engines hand over different pointer coordinates (WebKit rounds fractional client positions at zoom other than 1). A fixture is therefore recorded once and replayed everywhere; the live session is only compared with a one-unit tolerance, to catch a stale fixture. Playwright's `mouse.move` steps also differ between engines. This is an input difference, not a core one.

## Fluidity and costs (tasks 9.1 to 9.4, risks C1, C3, C6)

Machine: the owner's Mac (Apple silicon), Playwright's Chromium and WebKit headless, 60 Hz. Document: 10 Bases and 200 shapes (the baseline of 0008), zoom 0.6, one Base with 19 members dragged in 120 pointer moves.

Per pointer move, from handler entry to the end of the SVG patch (Chromium / WebKit):

| Situation | Total p50 | Total p95 | Of which core + boundary p50 | Of which SVG patch p50 | Frame interval vs idle |
|---|---|---|---|---|---|
| Free drag | 0.4 ms / 1 ms | 0.5 ms / 1 ms | 0.2 ms | 0.2 ms | 16.7 / 16.7 (idle 16.7) |
| Clamp engaged (most moves stopped) | 6.0 ms / 5 ms | 6.4 ms / 6 ms | 6.0 ms | 0 to 1 ms | 16.7 / 17 (idle 16.7 / 17) |
| Ctrl+wheel zoom, 20 steps | not per-move | | | | 16.7 / 17 (idle 16.7 / 17) |

- Threshold of the spec (p95 at most 8 ms, median frame within 10 % of idle): met on both engines, with about 20 % headroom for the engaged case. No boundary lever (typed arrays, flat buffers, batching) was needed or applied.
- Against the first spike's TypeScript numbers inside tldraw (free 0.5 ms mean / 0.8 p95; engaged 7.2 mean / 15 p95 / 18 max in Chromium): free is equal, engaged is about the same mean with a much tighter tail (p95 6.4 against 15). Rust/WASM is not faster here; it is more regular.
- Where the engaged cost lives: the core alone natively (aarch64, release) takes 1.5 ms p50 on the same document, the same code in WASM about 6 ms. The boundary itself (serde in both directions for about 20 changed shapes) is about 0.2 ms, measured on the free drag where the core takes 0.03 ms. So the cost is compute (separating-axis tests of 96-gon ellipses against 19 bars, 41 times per move because of the sampling and 40 bisections), about 4 times slower in WASM than native. Algorithmic levers exist and were not applied: fewer bisections, reuse of the previous separating axis, coarser polygons far from contact, WASM SIMD.
- Two inefficiencies of my own implementation were fixed after the first measure, results unchanged (unit tests and bit-exact fixtures still pass): the clamp construction repeated the footprint-overlap test for every pair of shapes (O(n^3)), which made the first move of a drag take 20 to 37 ms (two missed frames); after memoizing per pair of Bases it takes 0.8 to 4.5 ms natively. And the move loop translated a polygon per candidate pair; it now rejects by bounds first and translates once per fraction.
- Build settings: `opt-level = 3` gives a smaller WASM (284 KB) than `"s"` (385 KB) and is not slower. `wasm-opt -O3` brings it to 203 KB (88 to 76 KB gzip); it is not wired into the build.

Host callback (task 9.3, informational), per call, Chromium / WebKit: empty callback 0.15 / 0.10 us; callback taking a 60-character string and a size and returning `[w, h]`: 0.8 / 0.7 us; same with a 2.7 KB string (400 words): 0.9 / 1.9 us; a callback measuring a hidden DOM element: 16 / 39 us for 10 words, 244 / 160 us for 400 words. A post-it fit (7 measures) therefore costs 0.1 to 0.3 ms for 10 words and 0.6 to 0.9 ms for 400 words, nearly all of it DOM layout. The boundary round trip is not the constraint for text auto-fit; the layout is, as in tldraw.

Toolchain loop (task 9.4, risk C3): cold build of both crates and the JS package 21.8 s; one-line edit rebuilt in 3.0 s (`npm run build:core`), plus the Vite reload. Types: generated from Rust, no type written twice. Friction met: `tsify`'s `into_wasm_abi` is deprecated and needs `Ts<T>` in every exported signature; `Vec<String>` has no `Tsify` implementation (return it natively); optional fields come out as `x?: T | undefined`.

## Cross-engine run (task 10.1, risk C5)

- Whole suite on Playwright `chromium` and `webkit` (WebKit 27.2 on macOS): 124 runs, 124 pass (59 tests per engine plus 3 fluidity scenarios per engine), 66 + 3 `cargo test`s native.
- No scenario differs between engines. Test-side accommodations: the live-session comparison of the replay fixtures needs a one-unit tolerance (WebKit rounds fractional pointer positions at zoom other than 1, so two real sessions never end on the same bits; a replay does). WebKit's `performance.now()` has a 1 ms resolution, so its handling-time figures are quantized (free drag reads 0 or 1 ms).
- Ctrl+wheel zoom, Meta+Z and Ctrl+Y behave the same on both. Safari's pinch (gesture events) was not tested, as announced.
- As before (0008, R4), Playwright's WebKit is neither WKWebView (macOS shell) nor WebKitGTK (Linux shell). New for this architecture: the WASM module must also load and run there; the packaged-app smoke test remains the real answer and now also covers WASM support in both webviews.
