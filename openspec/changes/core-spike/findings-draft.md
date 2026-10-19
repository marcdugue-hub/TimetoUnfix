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
