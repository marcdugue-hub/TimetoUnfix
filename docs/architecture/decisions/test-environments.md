# Test environments

Use native tests for deterministic rules, Vitest for UI logic, Chromium for gestures and Electron for host integration. Replays compare native and browser behavior. Run Firefox and WebKit smoke tests and inspect standard and themed screenshots. Clean up child servers when workers exit.

## Alternatives and costs

A single browser suite would miss shell behavior. Full matrices on every change cost more. Focus and sign-in timing need observable readiness checks across engines.

Revisit if a regression escapes a selected suite or repeated failures indicate isolation problems.

Source decisions 0003, 0009, 0084, 0126, 0129, 0134, 0136, 0141.
