# 0004 - Licensing and visual assets

**Status**: Accepted (2026-10-11); code license still to choose

## Context

The project is free, open source and non-commercial. The unFIX material is CC BY-NC-SA (badge on the FR pattern library; see `unfix/10-sources-et-limites.md`). The pictograms on unFIX cards appear to come from Microsoft Office's icon library, which is licensed for use inside Microsoft apps only.

## Decision

- App code: open source under a permissive license (MIT or Apache-2.0, to be chosen before going public).
- Dependency on tldraw (hobby key, watermark) is accepted.
- unFIX-derived content (`unfix/` fiches, any adapted visuals) stays CC BY-NC-SA with attribution.
- Pictograms: open-license placeholders (Lucide ISC, Tabler MIT) in `assets/pictos/`, replaced by in-house drawings before the first public release. Microsoft Office icons are never used.
- Official unFIX images are documentation only and are not bundled in the app.

## Consequences

- Share-alike applies to adaptations of unFIX content, not to the app code, which is a separate work.
- The repository stays private until the code license and the status of unFIX-derived assets are settled. Going public exposes the whole history.
