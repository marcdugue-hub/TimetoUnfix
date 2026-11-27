# Proposal

## Why

The command language of `agent-commands` and `agent-commands-board` lives in the core and is reached today only through the open board (the test hook). An agent (Claude Code, opencode, a script) needs to create, read and change `.ttufx` files on disk without opening the app, from a terminal, on the three systems the app ships on (issue #199, owner decisions of 2026-11-22). This is the first channel of the agent block that works with no window.

## What Changes

- A new crate `crates/board-cli` builds a native binary, **`ttufx`**, a shell over the editor (`board-core`) and the codec (`board-file`), like `board-wasm`. Subcommands, help and messages in English:
  - `ttufx new <file> [--lang fr|en] [--title <t>]`: writes a new document.
  - `ttufx apply <file> [<commands.json> | -]`: applies a JSON array or JSON Lines of commands in order; all or nothing for one run (the file is left byte-identical when a command fails); prints the results and, on failure, the error with the index of the failing command. An image may be given by `path` as well as by base64 bytes; an official card cannot be placed by `ttufx` in this version and is refused with a clear error.
  - `ttufx describe <file> [--json]`, `ttufx kinds [--json]`, `ttufx schema`, `ttufx validate <file>`, `ttufx version`.
  - Human-readable output by default, `--json` on every subcommand; documented exit codes (0 ok, 1 command error, 2 usage, 3 file error).
  - Safe writes: a temporary file in the same folder, then a rename; a failed run never leaves a broken or half-written file. Writing a file that the app has open is allowed and documented in the help.
- The step that takes in the image bytes of a command (today `board_wasm::file::prepare_command_images`) moves to a crate that both the binding and the command line call, so that both give the same result; the editor still cannot reach the codec.
- The layering test (`crates/board-core/tests/layering.rs`) names the new crates and what they may depend on.
- Packaging: the binary is built natively in the packaging workflows (`package.yml` for macOS and Windows, `package-linux.yml`) and shipped as an extra resource `bin/ttufx` (`bin/ttufx.exe` on Windows), one binary per architecture on macOS, like the two dmg files. `npm run build:cli` builds it for the local machine; `npm run package` expects it built. The packaged smoke checks that the binary is there and that `ttufx version` prints the version of `package.json`.
- A file written by `ttufx` opens in the app with its elements drawn and laid out (an e2e test through the real chooser).
- README (where the binary is on each system, unsigned builds), `AGENTS.md` (crate list, commands) and a decision record.

## Capabilities

### New Capabilities

- `agent-cli`: the `ttufx` command-line tool: its subcommands, its input and output forms, its exit codes, its all-or-nothing and safe writes, how it takes images and refuses cards, and its version.

### Modified Capabilities

- `desktop-packaging`: every package carries the `ttufx` binary as a resource and the packaged smoke runs it.
- `board-core`: a new requirement that states the layers of the crates, the command line included (the editor never reaches the codec; the two shells reach both).

## Impact

- New crates: `crates/board-cli` (binary `ttufx`, its integration tests) and a shared library crate for the glue between editor and codec (design D2); `crates/board-wasm` re-exports it so the page and its tests are unchanged. Workspace `Cargo.toml`, `Cargo.lock`.
- `crates/board-core/tests/layering.rs`; `crates/board-core` unchanged otherwise (the schema of the language is not changed: the command line extends it in its own output, design D7).
- `package.json` (`build:cli`), a script `scripts/build-cli.ts`, `electron-builder.yml` (extra resources per system), `.github/workflows/package.yml`, `package-linux.yml`, `package-smoke.yml` (its paths name the two new crates), `.agents/skills/opencode-batch/scripts/gate.sh` (`--pkg` builds the CLI first), `e2e-packaged/`, a new `e2e/agent-cli.spec.ts`.
- No HostAdapter, IPC, preload or page change: the command line runs outside the app.
- Package size grows by one native binary of a few megabytes per package.
