# Modelling unFIX with ttufx

A short guide to drawing a correct unFIX diagram at the Base level with `ttufx`. It is a summary in our own words, not the model: the unFIX model is by Jurgen Appelo (The unFIX Company), see unfix.com. This guide is derived from the `unfix-model` skill of the TimeToUnfix repository (`.agents/skills/unfix-model/` and the files it routes to). The rule ids in brackets (V6, L4, …) are those of that skill.

Colors, outlines, icons and proportions are not your concern: each kind carries them. Your job is to choose the right kind for each need, put it in the right container, and let the core place it.

## The Base

A Base is the home of a group of people (a team to a few hundred), organized around one or more value streams, behaving like a company of its own. Everything else of the diagram lives in a Base. Draw one Base per organization unit; Bases do not overlap (B1).

The Base type says how strongly its products depend on each other. It is read from the outline only (V8), so choose it by kind and never write the type in the label:

| Kind | Type | Products |
|---|---|---|
| `base` | Fully Integrated | one product or service delivered as one solution; tight coordination, Facilitation Crews manage dependencies |
| `baseStronglyAligned` | Strongly Aligned | several products with many dependencies |
| `baseLooselyAligned` | Loosely Aligned | different products with few dependencies; an Experience Crew may follow the customer across them |
| `baseFullySegregated` | Fully Segregated | independent, possibly competing products (an incubator); no Experience Crew needed |

Create the Base first, then everything else with `"in": "<Base label>"`.

## Crews

A Crew is a small team (about three to nine people) with one purpose. Its type is its kind, read from color, icon and shape (V2, V11): the label is the client's own words ("Checkout", "Data Team"), never "Value Stream Crew".

Orientation is the role (V6): the core draws each kind in its orientation. Do not resize a horizontal Crew upright or the reverse: `describe` warns `orientation`.

| Need | Kind | Shape and place |
|---|---|---|
| Deliver value end to end to customers | `crewBar` (Value Stream) | horizontal bar; streams are stacked, left-aligned, equal length, overhanging the Base on both sides (L2, L3) |
| Set direction, rules and strategy | `crewGovernance` | horizontal, at the top of the Base, narrower than the streams (L1); the only managers of the Base |
| Provide shared technical or human services | `crewPlatform` | horizontal, at the bottom of the Base, may be full width (L1) |
| Help others work better (coaching, product ownership, dependencies) | `crewFacilitation` | vertical bar between the streams, may reach the Platform (L5) |
| Care for the customer experience across products | `crewExperience` | vertical bar on the **right**, crossing the streams (L4) |
| Care for suppliers and partners | `crewPartnership` | vertical bar on the **left**, crossing the streams (L4) |
| Make rare expertise available to the streams | `crewCapability` | square block on top of the streams, straddling one or more (L6) |

Several teams of the same kind are several Crews (a stack of bars, L9). A Governance Crew is expected in every Base.

## Turfs

A Turf is an area (a product, a code base, a domain) cultivated and protected by the same people: a middle layer without a manager, which lets a Base grow while Crews stay small. It is a grey band **behind** one or more stream bars, with its own name (L8). It is optional: draw one only when the streams share such an area.

| Kind | Turf type |
|---|---|
| `turfTeamOfTeams` | a large team (ten to fifty people) that reteams continuously into Crews |
| `turfHouse` | a large team that gives belonging, like a club |
| `turfProductArea` | a part of a product built and kept by the same group |
| `turfBusinessUnit` | a group with its own business model, strategy and revenue |

Create the Turf `in` the Base, then its Value Stream Crews `in` the Turf (path `"Base/Turf"` when needed). The legacy kind `turf` cannot be created.

## Forums

A Forum gathers people of different Crews around a shared concern (a craft, a market, a technology), led by a Chair. It is a white card with a pastel rim (V7), drawn **behind** the streams, extending above and below them, side by side with the other Forums (L7). Create it `in` the Base; its members are avatars.

| Kind | Concern |
|---|---|
| `forumFunctional` | a function, role or craft (design, testing) |
| `forumTechnological` | a tool or technology (web, mobile) |
| `forumMarket` | a market or market category |
| `forumRegional` | a region |
| `forumProduct` | a type or category of product |
| `forumBusinessModel` | a business model |
| `forumChannel` | a sales or marketing channel |
| `forumCustomerJourney` | a stage of the customer journey |
| `forumOrganizational` | structures, processes, ways of working |
| `forumSeasonal` | a season, holiday or yearly event |

A Forum discusses; a Capability Crew delivers. When the people do the work together as a team, use `crewCapability`.

## People

One person is one avatar (P1). Add them with `members` on a Crew or a Forum: a number, or a list of `{"label": "<first name>", "lead": true}`. The core places them in the bar, after the label (P3).

- The lead (Captain of a Crew, Chair of a Forum, Chief in the Governance Crew) is marked by `"lead": true` (P2): usually one per Crew or Forum; in the Governance Crew every member may be a lead.
- The same person may appear in several Crews (P4): give the same first name.
- Never write "Captain" or "Chair" in a label (P6).

## Annotations

- Investment horizon stars, created `in` a Crew, right after its name (A1, A2): `starMaintenance` (M), `starImprovement` (I), `starExtension` (E), `starDisruption` (D). Several when the effort is split.
- `lifecycleBadge`: the lifecycle stage of a stream, Turf or Base, at the edge of what it describes (A3, A5); its number is a member of the kind (`ttufx kinds --json`).
- Teaming kinds (`teamSteady`, `teamDynamic`, `teamMission`, `teamLiquid`) mark how a Crew is formed.

Annotations are optional: add them only when the request speaks of horizons, stages or teaming.

## What not to draw

- No connectors or arrows between unFIX shapes: relations are given by position and overlap (V9).
- No customer shape (V10).
- No type names in labels (V11): the kind carries the type.
- A Base inside a Base is a stream that is itself a Base (F1, B4): draw it as a separate Base next to the first, not nested.

## The warnings of `ttufx describe`

`describe` ends with warnings on the norm. A finished diagram has none.

| Code | Meaning | Fix |
|---|---|---|
| `outsideParent` | an avatar, star or badge sticks out of the box of its Crew or Forum (P3, A2) | give the Crew more room (`resize` it longer, or taller for a vertical one), use fewer members, or `move` the element back inside |
| `orphan` | a Crew, Turf or Forum lies on the page with no Base around it, or a star or badge belongs to no Crew, Forum or Turf | create it again with `"in"` naming its Base (or its Crew, Forum or Turf), or `move` it there |
| `basesOverlap` | two Bases (with what overhangs them) overlap (B1, B2) | `move` one Base away; create Bases without `at` so the core puts them side by side |
| `orientation` | a Crew is drawn in the wrong orientation for its role (V6) | `resize` it back to its orientation (the default size of its kind in `ttufx kinds`) |

## A good order of work

1. The Base, of the right type.
2. The Governance Crew at the top and the Platform Crew at the bottom.
3. The Turfs, then the Value Stream Crews (in their Turf, or in the Base).
4. The vertical Crews: Partnership left, Facilitation between, Experience right.
5. Capability Crews and Forums.
6. People (`members`), then stars and badges.

After each step: `ttufx describe`, fix the warnings, `ttufx render` and look at the picture.
