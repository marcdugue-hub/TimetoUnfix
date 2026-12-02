# 0004 - Licensing and visual assets

**Status**: Accepted (2026-10-11); amended (2026-10-19): code license chosen; amended (2026-10-26): the official cards may be bundled, see 0027; amended (2026-12-02): the repository is public, see 0099

## Context

The project is free, open source and non-commercial. The unFIX material is CC BY-NC-SA (badge on the FR pattern library; see `unfix/10-sources-et-limites.md`). The pictograms on unFIX cards appear to come from Microsoft Office's icon library, which is licensed for use inside Microsoft apps only.

## Decision

- App code: open source under a permissive dual license, `MIT OR Apache-2.0` (chosen 2026-10-19, the usual choice of the Rust ecosystem): users take the one that suits them. Copyright (c) 2026 Marc Dugué, Le sens de l'IA. Files: `LICENSE-MIT`, `LICENSE-APACHE`; the `license` fields of `package.json` and of the Cargo workspace say `MIT OR Apache-2.0`.
- ~~Dependency on tldraw (hobby key, watermark) is accepted.~~ No longer applies: tldraw is dropped (0010).
- unFIX-derived content (`unfix/` fiches, any adapted visuals) stays CC BY-NC-SA with attribution.
- Pictograms: open-license placeholders (Lucide ISC, Tabler MIT) in `assets/pictos/`, replaced by in-house drawings before the first public release. Microsoft Office icons are never used.
- Official unFIX images are documentation only and are not bundled in the app. **Amended by 0027 (2026-10-26): the official cards, English and French, are bundled; every other official image stays documentation only.**

## Consequences

- Share-alike applies to adaptations of unFIX content, not to the app code, which is a separate work.
- The repository stays private until the status of unFIX-derived assets (`unfix/`, including the official images, which are documentation only) and the replacement of the placeholder pictograms are settled. Choosing the code license does not make the repository public. Going public exposes the whole history.
- A permissive code license cannot forbid commercial use of the code. The non-commercial condition applies to the unFIX content (CC BY-NC-SA), which is a separate work.
