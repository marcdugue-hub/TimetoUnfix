//! The warnings of `describe` (change `agent-commands`, design D10): what breaks the unFIX norm and
//! can be checked from the shapes alone. The owner decided them for agents (#197): they live only
//! in `describe`, are never shown in the interface and never block anything.

use board_model::{Document, Family, Shape, definition};

use crate::commands::describe::Warning;
use crate::editor::shape_polygon;
use crate::geometry::{EPSILON, Poly, polygon_gap};
use crate::membership::{base_owner, effective_role, in_footprint, is_base, is_marker};

/// How far an element may stick out of its bar before it is outside, in document units.
const TOLERANCE: f64 = 0.5;
/// The ratio of the sides from which a default size is clearly horizontal or vertical.
const CLEARLY: f64 = 1.5;

fn warning(code: &str, ids: &[&Shape], message: String, rule: &str) -> Warning {
    Warning {
        code: code.to_owned(),
        ids: ids.iter().map(|s| s.id.0.clone()).collect(),
        message,
        rule: rule.to_owned(),
    }
}

fn family(s: &Shape) -> Option<Family> {
    definition(&s.kind).map(|d| d.family)
}

/// The warnings of every page, page by page, in the order of the codes: `outsideParent`,
/// `orphan`, `basesOverlap`, `orientation`.
pub fn warnings(doc: &Document) -> Vec<Warning> {
    doc.pages_view()
        .into_iter()
        .flat_map(|page| {
            let page = Document {
                shapes: page.shapes,
                ..Document::default()
            };
            let mut out = outside_parent(&page);
            out.extend(orphans(&page));
            out.extend(bases_overlap(&page));
            out.extend(orientation(&page));
            out
        })
        .collect()
}

/// An element whose parent is a Crew or a Forum and whose box is not inside the box of that
/// parent (P3, A2).
fn outside_parent(doc: &Document) -> Vec<Warning> {
    doc.shapes
        .iter()
        .filter_map(|s| {
            let parent = doc.find(s.parent.as_ref()?)?;
            if !effective_role(parent).peer {
                return None;
            }
            let inside = s.x >= parent.x - TOLERANCE
                && s.y >= parent.y - TOLERANCE
                && s.x + s.w <= parent.x + parent.w + TOLERANCE
                && s.y + s.h <= parent.y + parent.h + TOLERANCE;
            (!inside).then(|| {
                warning(
                    "outsideParent",
                    &[s, parent],
                    format!(
                        "{} sticks out of {}, the bar it belongs to: move it inside or make the bar larger.",
                        s.id.0, parent.id.0
                    ),
                    "P3, A2 (docs/business_needs/unfix/02-lire-le-schema.md)",
                )
            })
        })
        .collect()
}

/// A Crew, a Forum or a Turf with no Base owner, or an avatar, a star, a badge or a Teaming
/// Option with no parent.
fn orphans(doc: &Document) -> Vec<Warning> {
    doc.shapes
        .iter()
        .filter_map(|s| {
            let team = matches!(family(s), Some(Family::Crew | Family::Forum | Family::Turf));
            let member = matches!(
                family(s),
                Some(Family::Person | Family::Annotation | Family::Teaming)
            ) && definition(&s.kind).is_some_and(|d| d.image.is_none());
            let orphan = (team && !is_marker(s) && base_owner(doc, s).is_none())
                || (member && s.parent.is_none());
            orphan.then(|| {
                warning(
                    "orphan",
                    &[s],
                    if team {
                        format!("{} belongs to no Base: move it into a Base.", s.id.0)
                    } else {
                        format!(
                            "{} belongs to no team: move it into a Crew, a Forum or a Turf.",
                            s.id.0
                        )
                    },
                    "docs/business_needs/unfix/03-crews.md, docs/business_needs/unfix/04-forums.md, docs/business_needs/unfix/05-base-turf-gouvernance.md",
                )
            })
        })
        .collect()
}

/// The footprint of a Base: its outline and every shape that belongs to it and adds its box.
fn footprint(doc: &Document, base: &Shape) -> Vec<Poly> {
    doc.shapes
        .iter()
        .filter(|s| {
            s.id == base.id || (in_footprint(s) && base_owner(doc, s).as_ref() == Some(&base.id))
        })
        .map(shape_polygon)
        .collect()
}

/// Two Bases whose footprints overlap or touch (B1, B2; B3: it may be on purpose).
fn bases_overlap(doc: &Document) -> Vec<Warning> {
    let bases: Vec<(&Shape, Vec<Poly>)> = doc
        .shapes
        .iter()
        .filter(|s| is_base(s))
        .map(|s| (s, footprint(doc, s)))
        .collect();
    let mut out = Vec::new();
    for (i, (a, fa)) in bases.iter().enumerate() {
        for (b, fb) in &bases[i + 1..] {
            let meet = fa
                .iter()
                .any(|p| fb.iter().any(|q| polygon_gap(p, q) <= EPSILON));
            if meet {
                out.push(warning(
                    "basesOverlap",
                    &[a, b],
                    format!(
                        "The Bases {} and {} overlap or touch; it may be on purpose, to show a problem of the organization, otherwise move them apart.",
                        a.id.0, b.id.0
                    ),
                    "B1, B2, B3 (docs/business_needs/unfix/17-regles-implicites.md)",
                ));
            }
        }
    }
    out
}

/// A Crew whose default size is clearly horizontal drawn upright, or clearly vertical drawn lying
/// (V6: the orientation carries the role).
fn orientation(doc: &Document) -> Vec<Warning> {
    doc.shapes
        .iter()
        .filter_map(|s| {
            let def = definition(&s.kind).filter(|d| d.family == Family::Crew)?;
            let (w, h) = (def.default_size.w, def.default_size.h);
            let horizontal = w >= CLEARLY * h;
            let vertical = h >= CLEARLY * w;
            ((horizontal && s.h > s.w) || (vertical && s.w > s.h)).then(|| {
                warning(
                    "orientation",
                    &[s],
                    format!(
                        "{} is a {} drawn {}: its orientation carries its role; give it the orientation of its kind.",
                        s.id.0,
                        s.kind.0,
                        if horizontal { "upright" } else { "lying" }
                    ),
                    "V6 (docs/business_needs/unfix/02-lire-le-schema.md)",
                )
            })
        })
        .collect()
}
