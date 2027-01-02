---
name: unfix-model
description: unFIX organization-design knowledge for this project - Base (4 types), Turf, Crews (7 types), Forums (10 types), Governance Crew and Chiefs, scaling (League, Crowd), diagram annotations, roles, the card collection (EN/FR), and above all the unFIX visual norm - numbered rules for colors (hex), shapes, proportions, orientation, layering, avatars, stars and lifecycle badges. Load before writing or reviewing any spec, design, proposal, test, or shape that depends on unFIX semantics or on the diagram's visual conventions.
---

# unFIX model (router + visual rules)

The knowledge lives in `docs/business_needs/unfix/` (French, read-only). This skill routes to it and carries a **compact copy of the visual rules** so a shape or layout task does not need the whole file. Read only the file you need. **Cite rule IDs and file paths** (e.g. "V6, `docs/business_needs/unfix/02-lire-le-schema.md`"); do not paste long passages into specs.

## Which file for which question

| Question | Read |
|---|---|
| What is unFIX, its principles, what it is not | `docs/business_needs/unfix/01-vue-d-ensemble.md` |
| **Visual norm**: numbered rules, palette, proportions, layering, people, annotations, fractal, what is NOT established | `docs/business_needs/unfix/02-lire-le-schema.md` |
| Crew types, Captain, which Crew for which need | `docs/business_needs/unfix/03-crews.md` |
| Forum types, Chair, Forum vs Capability Crew | `docs/business_needs/unfix/04-forums.md` |
| Base and its 4 types, Turf and its 4 types, Governance Crew, Chiefs | `docs/business_needs/unfix/05-base-turf-gouvernance.md` |
| Scaling: Cluster, League, Crowd, Domain, Realm (out of v1) | `docs/business_needs/unfix/06-mise-a-l-echelle.md` |
| Investment Horizons, Lifecycle Stages, Teaming Options | `docs/business_needs/unfix/07-annotations-du-schema.md` |
| Role Attributes, Participation Levels, Time Commitments, Role Assignment | `docs/business_needs/unfix/08-roles-et-participation.md` |
| Other pattern sets (decision, goals, process, growth, Dependency Breakers) | `docs/business_needs/unfix/09-autres-bibliotheques-de-patterns.md` |
| Sources, EN to FR glossary, observed vs interpreted, rights | `docs/business_needs/unfix/10-sources-et-limites.md` |
| FR pattern library details, known typos in that PDF | `docs/business_needs/unfix/11-complements-librairie-patterns-fr.md` |
| What the training cards confirm or correct, card numbering, EN/FR vocabulary gaps | `docs/business_needs/unfix/12-ce-que-les-cartes-precisent.md` |
| Team Identity Starter Kit (21 fields, 7 application levels) | `docs/business_needs/unfix/13-team-identity-starter-kit.md` |
| How unFIX is presented in a client workshop (13-step build-up) | `docs/business_needs/unfix/14-presentation-atelier-client.md` |
| The visual kit (shapes, sizes, avatars) and the 4 example diagrams | `docs/business_needs/unfix/15-kit-visuel-et-exemples.md` |
| Implicit practice rules (Bases do not overlap, Base footprint, Base inside a Base, free avatar image) | `docs/business_needs/unfix/17-regles-implicites.md` |
| The 82 cards, EN and FR images and transcribed texts | `docs/business_needs/unfix/cartes/README.md` |

Reference images: `docs/business_needs/unfix/images/` (`modele-complet-base.png` = Base-level diagram; `cartes-*.png` = card sheets) and `docs/business_needs/unfix/images/kit/` (`kit-formes.png` = every shape of the kit; `exemple-1..4-*.png` = the four example diagrams, one per Base type).

## Visual norm - quick reference

Full table, evidence levels and exclusions: `docs/business_needs/unfix/02-lire-le-schema.md`. Evidence codes: **K** kit shapes, **E** kit examples, **A** workshop deck, **C** official cards, **O** official model diagram, **I** interpretation (never promote to a requirement), **P** implicit practice convention stated by the project owner (`docs/business_needs/unfix/17-regles-implicites.md`; not written by unFIX, never present it as an unFIX fact; not to be confused with the people rules P1 to P6).

### General (V)

| ID | Rule |
|---|---|
| V1 | Board background `#f2f2f2`. Bases have no fill of their own. |
| V2 | Each Crew type has one fixed solid fill color; type is read from color + icon, not from the text. |
| V3 | Crew = rounded rectangle, solid fill, thick black outline, no gradient or shadow. Editor note: the editor draws one soft shadow under every element, a departure decided by the owner (decision 0071). |
| V4 | Crew label at the top; icon at the right end of a horizontal bar, bottom-centered on a vertical or square shape. |
| V5 | The icon keeps a fixed size when the shape is resized. |
| V6 | **Orientation = role**: horizontal = Value Stream, Governance, Platform; vertical = Facilitation, Experience, Partnership; square block = Capability. |
| V7 | A Forum is a **white card with a double outline** (black + pastel type-colored rim), never a colored fill. |
| V8 | The Base type is read from its **outline style**; it is usually not written. |
| V9 | No arrows or connectors: relations are given by position and overlap. |
| V10 | The customer is not drawn. |
| V11 | Labels are free text (client words); the type is carried by color, icon and shape. |

### Palette

| Element | Color | Icon |
|---|---|---|
| Value Stream Crew | `#fad45a` | bar chart with rising arrow |
| Governance Crew | `#5abdfa` | org chart (1 over 3 people) |
| Platform Crew | `#5afa84` | railway track |
| Facilitation Crew | `#715afa` (white label) | flowchart (diamond, circles, square) |
| Experience Crew | `#fa5ad0` | hibiscus |
| Partnership Crew | `#e7fa5a` | handshake |
| Capability Crew | `#fa5a5a` (white label) | crossed wrench and screwdriver |
| Regional Forum rim | `#c3fdbb` | globe |
| Functional Forum rim | `#fdedbb` | paint roller |
| Market Forum rim | `#bbe4fd` | market stall |
| Technological Forum rim | `#fdbbec` | USB cable |
| Turf | fill `#d9d9d9`, border `#bfbfbf`, square corners | picket fence |
| Base | black outline, no fill | house, bottom-centered on the outline |
| Avatar | white disc + yellow emoji `#ffb02e` (the kit's faces match the Fluent Emoji Flat style; the image is free, see H1) | - |
| Lead avatar | light grey disc (about `#d8d8d8`) with double ring | - |

Crew outline and text: black `#000000`. The six other Forum types have no shape in the kit (card colors in `docs/business_needs/unfix/04-forums.md`).

### Proportions (kit, points; ratios matter, absolute size does not)

- Horizontal Crew bar: **44** high; lengths **303 / 452 / 598** (1 : 1.5 : 2).
- Vertical Crew bar: **56** wide; heights **189 / 266 / 359**.
- Capability Crew: about **1.07 : 1**, sizes 104 x 98, 136 x 128, 177 x 166.
- Forum: horizontal 278 x 64, tall 143 x 226, square 143 x 156.
- Turf: 594 x 112, 393 x 112, 220 x 162.
- Base: about **1.04 : 1** (very slightly wider than tall).

### Base outline

Fully Integrated = **solid**; Strongly Aligned = **long dashes**; Loosely Aligned = **short dashes**; Fully Segregated = **dotted**. Label in two lines at top center; house at bottom center on the outline.

### Layering, back to front (L)

1. Board. 2. Base outline and house. 3. Forums. 4. Turf. 5. Value Stream bars (including the part that overhangs the circle). 6. Governance (top) and Platform (bottom), which overlap the Base outline. 7. Capability blocks and the vertical Crews (relative order not observed). 8. Avatars, stars, badges.

| ID | Rule |
|---|---|
| L1 | Governance at the top, Platform at the bottom; Governance is narrower than the streams, Platform may be full width. |
| L2 | Streams are bars stacked vertically, left-aligned, of equal length within one group. |
| L3 | **Streams overhang the Base circle** on both sides. |
| L4 | **Partnership on the left, Experience on the right**, as vertical bars crossing the streams; stream ends remain visible beyond them. |
| L5 | Facilitation is a vertical bar between the streams; it may reach down to the Platform. |
| L6 | Capability is a block on top of the streams, straddling 1 to all of them; several allowed. |
| L7 | Forums are tall boxes side by side, **behind** the streams, extending above and below them; icon at the bottom. |
| L8 | A Turf is a grey band **behind** one or more stream bars, with its own name on top and the fence at the bottom; optional (absent in 2 of 4 examples). |
| L9 | A **stack** of 2 or 3 offset bars = several teams of the same kind. |
| L10 | The Platform may cover part of the house. |
| L11 | No ordering among Forums or among vertical Crews. |

### People and annotations

| ID | Rule |
|---|---|
| P1 | One person = one round avatar on a white disc; the kit draws an emoji, the image is free in practice (H1). |
| P2 | The team lead (Captain / Chair / Chief) is a **grey disc with a double ring**, usually one per Crew or Forum; in a Governance Crew every member may carry it. |
| P3 | Avatars sit in the bar after the name and stars, evenly spaced; in a vertical bar they stack in the middle. |
| P4 | The same avatar may appear in several Crews. |
| P5 | First names go below the avatar when naming the leadership. |
| P6 | No "Captain" or "Chair" label appears in the examples; the role is read from the lead marker. |
| A1 | Investment Horizon = 8-point star, white letter, black outline: **M** `#c20606`, **I** `#c29506`, **A** `#1cc206` (**E** on the current card), **D** `#0633c2`. Color and rank are the stable marker, not the letter. |
| A2 | Stars sit to the left of the bar, right after the name; several per Crew when effort is split. |
| A3 | Lifecycle badge = dark disc, white number, small round icon touching its edge. |
| A4 | Badge colors observed: 1 `#610348`, 2 `#580361`, 3 `#100361`, 4 `#033d61`, 7 `#0e6103`, 8 `#566103`; 5, 6, 9, 10 not observed. Icons: 1 bulb, 2 magnifier, 3 video call, 4 flask, 7 banknotes, 8 globe. |
| A5 | Badges attach to the edge of the Turf or stream group they describe; several badges (1+2, 3+4) for a line that spans stages. |
| A6 | Teaming Options, Participation Levels and Time Commitments are cards, not diagram shapes. |
| F1 | A **house** placed in a stream bar means that stream is itself a Base. |
| F2 | That Base may be drawn outside the circle with its own outline (its own Base type). |

### Implicit practice (B and H, evidence P)

Source: `docs/business_needs/unfix/17-regles-implicites.md`. Conventions of practice, not written by unFIX.

| ID | Rule |
|---|---|
| B1 | Two Bases do not overlap. |
| B2 | A Base's footprint is its circle plus the members that overhang it; the footprint is what must not touch another. |
| B3 | An overlap may be drawn on purpose to show an organization problem: B1 is a default, not a law of the model. |
| B4 | A Base that belongs to another Base is a small ring with a house inside and its name below; its detail is a separate Base (variant of F1 and F2). |
| H1 | An avatar's image is free: smiley (default, as in the kit), photo, illustration. |
| H2 | An avatar's meaning is carried by its surround (white disc, grey double ring for the lead, P2), not by the image (interpretation, to confirm for photos). |

### Not established (do not invent)

No absolute sizes, no spacing or alignment rule, no limits on avatars per bar, bars per Turf or Forums per Base, no meaning for bar length, no meaning for the black-ring avatar variant, no shapes for the six other Forum types or for League and Crowd levels in the kit.

## Rules

- v1 scope is the Base level: files 01 to 05 and 17 plus 02's visual norm are the core; load 06 to 09 only when the task explicitly needs them.
- unFIX terms stay in English everywhere (Crew, Turf, Forum, Captain, Chair, Chief).
- Facts written by unFIX (**T**, **C**) and facts observed on diagrams (**K**, **E**, **A**, **O**) are distinguished in `02` and `10`. Do not promote an interpretation (**I**) to a requirement without saying so.
- If the FR library (`11`) disagrees with unfix.com or the cards, unfix.com and the cards win.
- Example diagrams are illustrations of the four Base types only; their content is not domain guidance. Mappings to other frameworks are out of scope for this skill.
- Names used in the user's client-workshop deck (`14`) are fictional; reuse neither the example company name nor its people's names.
- App icons are placeholders in `assets/pictos/`, not the official artwork. Official images are documentation only, except the official cards bundled in `assets/cards/` (decision 0027).
- Avatar images (emoji sets, drawn people) are open-license collections in `assets/avatars/`; licenses and attribution duties are in `assets/README.md`. Do not bundle a set without checking its row there (OpenMoji is share-alike).
- The product lets the user do anything: do not encode unFIX rules as hard constraints or warnings; visual rules are defaults and style, not validation. The single exception is B1 (Bases do not overlap), a default the user can disable per document.
