# 0011 - Core spike findings (Rust/WASM core, own board)

**Status**: Accepted (2026-10-19), owner go given on 2026-10-19 (change `core-spike`, task 11.5)

## Context

Decision 0010 dropped tldraw and proposed architecture B: a headless core in Rust compiled to WASM, a TypeScript page that forwards raw input and draws SVG. The change `core-spike` built one vertical slice (select, move a Base with its members, Escape, camera, Base non-overlap with its switch, undo and redo) to answer the risks that decide it. The slice is about 2 500 lines of Rust (tests included) and 500 of TypeScript, covered by 57 spec scenarios.

Pinned: Rust 1.98.0, `wasm-bindgen` 0.2.129 (crate and CLI), `tsify` 0.5.8, `serde` 1.0.229, `serde-wasm-bindgen` 0.6.5, `libm` 0.2.16, `js-sys` 0.3.106, `serde_json` 1.0.154 (tests, `float_roundtrip`), Playwright 1.64.0 (WebKit 27.2), Vite 8.3.4, TypeScript 7.0.2, Biome 2.5.15. Machine: Apple silicon Mac, headless browsers at 60 Hz.

## Verdicts

| Risk | Verdict | In one line |
|---|---|---|
| C1 Boundary cost and fluidity | **Go** | thresholds met on both engines; the boundary costs about 0.2 ms, the clamp is compute-bound and now has about 2x headroom |
| C2 Determinism and parity | **Go** | native, WASM in Chromium and WASM in WebKit end in bit-identical states on replayed real sessions |
| C3 Two-language ergonomics and shared types | **Go with workaround** | types are generated, nothing is written twice; `tsify` needs the `Ts<T>` wrapper, rustup is keg-only on Homebrew |
| C4 Gesture and undo semantics | **Go** | 57 of 57 scenarios pass with no workaround; the three workarounds of 0008 are gone |
| C5 WebKit | **Go**, with a limit | no scenario differs; Playwright's WebKit is not the shell's webview |
| C6 Host callback (informational) | Cheap | a WASM to JS call costs about 1 us; DOM layout is what costs |

**Recommendation: adopt architecture B** and open the `scaffold` change on it. Carried risks are at the end.

## C1. Boundary cost and fluidity

Per pointer move, from handler entry to the end of the SVG patch, on 10 Bases and 200 shapes (the baseline of 0008), one Base dragged with its 19 members, 120 moves, Chromium / WebKit (`e2e/fluidity.spec.ts`, run alone after the other projects):

| Situation | Total p50 | Total p95 | Core + boundary p50 | SVG patch p50 | Median frame (idle) |
|---|---|---|---|---|---|
| Free drag | 0.3 / 1 ms | 0.5 / 1 ms | 0.1 to 0.2 ms | 0.2 ms | 16.7 / 16 (16.7 / 17) |
| Clamp engaged | 3.1 / 3.0 ms | 3.5 / 4.0 ms | 3.0 / 3.0 ms | 0.1 / 0 ms | 16.7 / 16 (16.7 / 17) |
| Ctrl+wheel zoom, 20 steps | | | | | 16.7 / 17 (16.7 / 17) |

- The spec limit (p95 at most 8 ms, median frame within 10 % of idle) holds on both. No boundary lever (typed arrays, flat buffers, batching) was needed, so none was applied.
- Against 0008 inside tldraw (free 0.5 ms mean, 0.8 p95; engaged 7.2 mean, 15 p95, 18 max in Chromium): free is equal; engaged has about the same mean with a much tighter tail. Rust is not faster here; it is more regular.
- The boundary itself, serde in both directions for about 20 changed shapes, is about 0.2 ms (visible on the free drag, where the core takes 0.03 ms natively). The engaged cost is compute: separating-axis tests of 96-gon ellipses against 19 bars, 41 times per move (sampling and 40 bisections). Natively 0.4 ms, in WASM about 3 ms, which is about 7 times slower than native (first measure, before the lever below: 1.5 ms native, 6 ms WASM). `opt-level = 3` gave a smaller binary and no speed change. One algorithmic lever was applied after CI (below): the bisection stops when the interval left is under 1e-7 unit instead of always running 40 steps. Others are held: reusing the last separating axis, coarser polygons far from contact, WASM SIMD.
- Two inefficiencies of the spike code were found by the measure and fixed, results unchanged (unit tests and bit-exact fixtures pass): the clamp construction repeated the footprint test per pair of shapes (first move of a drag took 20 to 37 ms, two lost frames; now 1 to 5 ms natively), and each candidate pair translated its own polygon copy.
- On the CI runner (GitHub-hosted Ubuntu): Chromium engaged p50 2.6 ms, p95 2.9 ms, frames 16.7 ms; WebKit handles moves in 1 to 5 ms at p95 but its frame median is 75 ms on the free drag (16 ms idle), because headless WebKit renders in software on a shared machine. The frame-interval assertion is therefore not applied to WebKit under CI (`e2e/fluidity.spec.ts`); the handling-time limit is applied everywhere. A real-hardware WebKit measure belongs to the packaged-app smoke test.
- CI found the margin too thin: on a shared runner WebKit measured a 9 ms p95 against the 8 ms limit (the first run passed, the next did not, so no retry could be trusted). The adaptive bisection halved the engaged cost (p95 6.3 to 3.5 ms in Chromium, about 6 to 4 ms in WebKit, native 1.47 to 0.39 ms p50) and moved the recorded positions by at most 2e-9 unit, so the parity fixtures were regenerated on purpose and replay bit-for-bit again on native, Chromium and WebKit. Margin on this machine: about 2x. A slower machine or a larger Base needs the algorithmic levers first.

## C2. Determinism and parity

- Rules applied (design D3): `f64` only, `libm` for `sin`, `cos`, `exp`, no hash iteration, no clock or random source, ids from the document. A test (`tests/determinism.rs`) bans the tokens in production code and fails if one is added.
- Two real sessions recorded in Chromium are committed as fixtures (`crates/board-core/tests/fixtures/`): a stopped drag (14 events) and a full session (79 events: stopped drag, canceled drag, pan, zoom, shift-selection, setting off, undo, redo). The same files are replayed by `cargo test` and by Playwright on both engines, with exact equality on `f64`. All pass.
- The only divergence found was in the test: `serde_json` without `float_roundtrip` read one coordinate one ULP off. Any real fixture reader must parse floats exactly.
- Two real sessions never end on the same bits across engines, because the engines hand over different pointer coordinates (WebKit rounds fractional client positions at zoom other than 1). That is an input difference; a recording is made once and replayed everywhere. Mutation check: changing the ellipse resolution makes the native test and both browser projects fail.

## C3. Two-language ergonomics and shared types

- Types: generated from the Rust definitions with `tsify` (behind a `ts` feature of `board-core`, which stays web-free). `Input`, `Delta`, `Document` and the rest are TypeScript types with no hand-written copy; `tsc` rejects a wrong shape.
- Friction: `#[tsify(into_wasm_abi, from_wasm_abi)]` is deprecated (memory leak on failed conversion), so every exported function uses `Ts<T>` with `to_rust()` and `into_ts()?`; `Vec<String>` has no `Tsify` implementation (returned natively); optional fields come out as `x?: T | undefined`. `ts-rs` was not tried.
- Loop: cold build of both crates and the package 21.8 s; a one-line Rust edit rebuilt in 3.0 s, plus the Vite reload. WASM size 284 KB (88 KB gzip); with `wasm-opt -O3` 203 KB (76 KB gzip), not wired in.
- Toolchain on macOS: Homebrew's `rustup` is keg-only, so a bare `cargo` ignores `rust-toolchain.toml` and has no WASM target. Scripts in `scripts/` put it first in `PATH`; the owner approved installing `rustup`, `wasm-bindgen` and `binaryen` on 2026-10-19. CI installs the same through a local action (cache keyed on `Cargo.lock`).

## C4. Gesture and undo semantics

- 57 scenarios (interaction 19, non-overlap 13, undo 14, core 11: rendering 4, replay 4, fluidity 3), all pass with no workaround on both engines. Mutation checks: each family fails when its behavior is broken (rule never applied, no drag threshold, huge hit margin, threshold in document units, undo applying the wrong side, Escape not restoring, zoom ignoring the pointer, Ctrl+Y missing, inverted setting, drawing frozen, a click recorded as a step).
- The three workarounds of 0008 are not needed: no wrapped `undo`, `redo` or `bail` (the rule lives in the gesture, undo applies recorded states directly), selection steps never exist (selection, camera and settings are session state outside the records), Ctrl+Y is a line in the key handler.
- The non-overlap rule is the same algorithm as the first spike's, now inside the translating state: exact contact, one offset for the whole moving set, no sliding, retreat follows the pointer.
- A test weakness found by the exercise: "3 px does not move at 200 %" did not distinguish a threshold in document units; "5 px moves 2.5" was added.

## C5. WebKit

Whole suite on `chromium` and `webkit`: no scenario differs. Test-side accommodations: a one-unit tolerance when comparing a live session with a recording (above), and WebKit's 1 ms `performance.now()` resolution quantizes its handling-time figures. Playwright's WebKit is neither WKWebView nor WebKitGTK; the packaged-app smoke test of 0003 remains the real answer, and now also covers WASM support in both webviews.

## C6. Host callback (informational)

Per call, Chromium / WebKit: empty callback 0.15 / 0.10 us; a callback taking a string and a size and returning `[w, h]`, 0.8 / 0.7 us (0.9 / 1.9 us with a 2.7 KB string); a callback measuring a hidden DOM element 16 / 39 us for 10 words and 244 / 160 us for 400 words. A post-it fit (7 measures) costs 0.1 to 0.5 ms for 10 words and 0.6 to 1 ms for 400 words, nearly all of it DOM layout. The WASM to JS round trip is not the constraint for text auto-fit.

## Findings about the product, to confirm by the owner

- A Base is hit by its outline only (3 px), its empty interior is a way to reach members and the canvas. It worked in every scenario; whether it feels right needs the owner to try it (`npm run dev`, demo document). *Decided since (decision 0024): a Base is hit anywhere inside its outline, and Alt or Control starts a region selection from there.*
- Members are carried rigidly by a Base move. A member dragged alone is constrained too, since it changes its Base's footprint.
- Exact contact (0.25 micro-pixel short) still has no visible margin. The question of contact tolerance is unchanged.
- Fluidity limit proposed in the spec (8 ms at p95 per move, median frame within 10 %): met; keep or change.

## Risks carried to the scaffold

- **Rich text and post-it auto-fit** were not in the slice. TipTap in a DOM overlay positioned from core coordinates, and the core calling text measurement (cheap, C6), are the next thing to prove.
- **Compute margin** of the clamp (about 2x after the first lever): apply the held levers before the first large diagram.
- **Delta size** was measured with about 20 changed shapes per move; a Base with hundreds of members would send more. Measure when members are real.
- **Safari pinch** (gesture events) and WASM in WKWebView and WebKitGTK are untested.
- **Path-dependent clamp and batching**: whether one call per animation frame is acceptable for the real editor stays open (no lever was needed).
- **Fixtures** must be regenerated on purpose when behavior changes, and every fixture reader must parse floats exactly.

## Where the spike code is

Decided by the owner on 2026-10-19: **the spike code is kept** as the seed of the `scaffold` change, unlike the first spike. It is on branch `change/core-spike`: the core (`crates/board-core`: model, geometry, history, gesture state machine, camera), the WASM binding (`crates/board-wasm`), the page (`src/app/`), the e2e tests (57 scenarios plus the harness checks), the parity fixtures and the CI additions. The placeholder shapes (Base ellipse, Crew bar rectangle), the demo document and the host-callback probe (`bench_host_callback`, `e2e/host-callback.spec.ts`) are provisional and are replaced or removed by the changes that follow.
