---
name: unfix-model
description: unFIX organization-design knowledge for this project - Base, Turf, Crews (7 types), Forums (10 types), Governance Crew and Chiefs, scaling (League, Crowd), diagram annotations, roles, and the official unFIX visual norm (colors, shapes, icons, nesting). Load before writing or reviewing any spec, design, proposal, test, or shape that depends on unFIX semantics or on the diagram's visual conventions.
---

# unFIX model (router)

This skill is an index. The knowledge lives in `unfix/` (French, read-only). Read only the file you need; never paste its content into specs, cite the path.

## Which file for which question

| Question | Read |
|---|---|
| What is unFIX, its principles, what it is not | `unfix/01-vue-d-ensemble.md` |
| **Visual norm**: legend, colors, shapes, nesting, people, rings | `unfix/02-lire-le-schema.md` |
| Crew types, Captain, which Crew for which need | `unfix/03-crews.md` |
| Forum types, Chair, Forum vs Capability Crew | `unfix/04-forums.md` |
| Base and its 4 types, Turf and its 4 types, Governance Crew, Chiefs | `unfix/05-base-turf-gouvernance.md` |
| Scaling: Cluster, League, Crowd, Domain, Realm (out of v1) | `unfix/06-mise-a-l-echelle.md` |
| Investment Horizons, Lifecycle Stages, Teaming Options (out of v1) | `unfix/07-annotations-du-schema.md` |
| Role Attributes, Participation Levels, Time Commitments | `unfix/08-roles-et-participation.md` |
| Other pattern sets (decision, goals, process, growth) | `unfix/09-autres-bibliotheques-de-patterns.md` |
| EN to FR glossary, sources, what is observed vs interpreted, rights | `unfix/10-sources-et-limites.md` |
| Details from the FR pattern library, known typos in the PDF | `unfix/11-complements-librairie-patterns-fr.md` |

Official reference images: `unfix/images/` (`modele-complet-base.png` is the Base-level diagram; `cartes-*.png` are the card sheets).

## Rules

- v1 scope is the Base level: files 01 to 05 are the core; load 06 to 09 only when the task explicitly needs them.
- unFIX terms stay in English everywhere (Crew, Turf, Forum, Captain, Chair, Chief).
- Facts observed on the official diagrams and facts written by unFIX are distinguished in `02` and `10`. Do not promote an interpretation to a requirement without saying so.
- If the FR library (`11`) disagrees with unfix.com or the cards, unfix.com and the cards win.
- App icons are placeholders in `assets/pictos/`, not the official artwork. Official images are documentation only.
- The product lets the user do anything: do not encode unFIX rules as hard constraints or warnings.
