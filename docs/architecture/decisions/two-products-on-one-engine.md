# Two products on one engine

Practitioners need local files while workshops need a shared address. Keep a strict TypeScript web UI, Electron for desktop and a browser client for shared sessions. HostAdapter isolates platform operations. The later browser product expands the original desktop scope.

## Alternatives and costs

Separate native clients would duplicate gestures. One Chromium engine limits desktop variation at the cost of a larger package. Browser workshops still require cross-engine smoke tests.

Revisit if a host cannot implement a required interaction through the adapter.

Source decisions 0001, 0017, 0101.
