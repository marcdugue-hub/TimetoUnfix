STRICT TDD. Non-negotiable: the owner rejects any implementation written before its test. A violation makes the coordinator discard your apply work and restart the step.

Work in red-green cycles, one scenario (or a few scenarios of the same requirement) at a time:

1. RED: write the test(s) only. No implementation code, not even a stub; the only exception is the empty minimum a compiled language needs to compile (a body that is `todo!()`, or a TypeScript function that throws 'not implemented'), declared with a `Stub:` line in the commit message. Inline Rust tests inside a source file are allowed only in a test commit that carries an `Inline:` line.
2. Run them and SEE them fail for the right reason: an assertion, a timeout on an element that does not exist yet, a panic. A syntax, import or compile error is not a red test.
3. Commit ONLY the tests. Subject `test(<area>): <Requirement> › <Scenario>`. Body, one line: `Red: '<exact command>' -> <failing test names and the failure message>`. `Red: n/a (<reason>)` is allowed only for a regression test of behavior that already holds, never to hide a test written late.
4. GREEN: write the minimum implementation that makes them pass. Nothing the tests do not demand: extra behavior needs its own failing test first. Run the same command until it passes.
5. Commit ONLY the implementation. Subject `feat(<area>): ...` or `fix(<area>): ...`. Body line: `Green: '<same command>' -> passed`. Tick the matching tasks of tasks.md in this commit.
6. REFACTOR in a separate `refactor(<area>): ...` commit with its own `Green:` line; tests untouched.

Rules of the history, which the coordinator checks with a script and by re-running your Red commands on your old commits:
- The first commit of the apply step is a `test` commit. Two `feat`/`fix` commits never follow each other without a `test` commit between them.
- A commit never mixes test files and implementation files.
- A test that passes the first time it runs is vacuous: make it stricter or justify it in the commit body.
- Never edit a test to make it pass. A wrong test is fixed in its own `test` commit that says why.
- Give every `Red:` command exactly as it can be pasted and run from the repository root (one test file or one `-g` filter, one `cargo test` filter), so that it can be replayed alone.
- Rust tests and Vitest tests first for logic with no browser; Playwright tests for every user-visible scenario, named `<Requirement> › <Scenario>`.
- Your final report ends with a table: commit hash, Red command, how it failed, Green commit hash. Copy every hash from `git log --oneline`, never from memory.
- A change that touches the interface: your final report lists the screens you touched (the review captures them for its visual check). Never draw a third-party mark or logo from memory: take it from its owner's official asset pack, or report it as missing.
