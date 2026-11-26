//! The command line `ttufx` (change `agent-cli`): its subcommands, so that `main` only maps the
//! result to an exit code.

use std::io::{Read, Write};

/// Runs `ttufx` with `args` (without the program name) and returns the exit code.
pub fn run(
    args: &[String],
    stdin: &mut dyn Read,
    stdout: &mut dyn Write,
    stderr: &mut dyn Write,
) -> i32 {
    let _ = (args, stdin, stdout, stderr);
    todo!()
}
