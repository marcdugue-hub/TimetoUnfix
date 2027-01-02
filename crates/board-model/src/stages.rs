//! The ten lifecycle stages of the badges (spec `lifecycle-badges`, design D1 and D7): number,
//! name key, icon and disc colour, as data. The page draws a badge from this table and from the
//! number of the shape, so the colours and the icons are written once. The colours of 1, 2, 3, 4,
//! 7 and 8 are observed on the kit (A4, `docs/business_needs/unfix/02-lire-le-schema.md`); those of 5, 6, 9 and 10 are
//! editor choices of the same family, where `docs/business_needs/unfix/` is silent.

use serde::Serialize;
#[cfg(feature = "ts")]
use tsify::Tsify;

/// A lifecycle stage: what a badge of this number looks like.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Stage {
    pub number: u32,
    /// Key of the name in the interface dictionaries: the model holds no interface text.
    pub name_key: &'static str,
    /// File stem of the pictogram in `assets/pictos/`.
    pub icon: &'static str,
    /// The colour of the disc.
    pub color: &'static str,
}

/// The colour of the disc of a badge above the last stage: neutral, with no icon.
pub const NEUTRAL: &str = "#333333";

/// The ten stages, in order.
pub const STAGES: [Stage; 10] = [
    Stage {
        number: 1,
        name_key: "stage.1",
        icon: "badge-initiation",
        color: "#610348",
    },
    Stage {
        number: 2,
        name_key: "stage.2",
        icon: "badge-expedition",
        color: "#580361",
    },
    Stage {
        number: 3,
        name_key: "stage.3",
        icon: "badge-formation",
        color: "#100361",
    },
    Stage {
        number: 4,
        name_key: "stage.4",
        icon: "badge-validation",
        color: "#033d61",
    },
    Stage {
        number: 5,
        name_key: "stage.5",
        icon: "badge-stabilization",
        color: "#036153",
    },
    Stage {
        number: 6,
        name_key: "stage.6",
        icon: "badge-acceleration",
        color: "#036118",
    },
    Stage {
        number: 7,
        name_key: "stage.7",
        icon: "badge-crystallization",
        color: "#0e6103",
    },
    Stage {
        number: 8,
        name_key: "stage.8",
        icon: "badge-expansion",
        color: "#566103",
    },
    Stage {
        number: 9,
        name_key: "stage.9",
        icon: "badge-conservation",
        color: "#613403",
    },
    Stage {
        number: 10,
        name_key: "stage.10",
        icon: "badge-termination",
        color: "#610303",
    },
];

/// The stage of a number, or `None` above the last stage (and for 0).
pub fn stage(number: u32) -> Option<Stage> {
    let index = usize::try_from(number.checked_sub(1)?).ok()?;
    STAGES.get(index).copied()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_ten_stages_have_their_colours_and_icons() {
        let colors = [
            "#610348", "#580361", "#100361", "#033d61", "#036153", "#036118", "#0e6103", "#566103",
            "#613403", "#610303",
        ];
        let icons = [
            "badge-initiation",
            "badge-expedition",
            "badge-formation",
            "badge-validation",
            "badge-stabilization",
            "badge-acceleration",
            "badge-crystallization",
            "badge-expansion",
            "badge-conservation",
            "badge-termination",
        ];
        for n in 1..=10u32 {
            let s = stage(n).expect("a stage");
            let i = (n - 1) as usize;
            assert_eq!(s.number, n);
            assert_eq!(s.name_key, format!("stage.{n}"));
            assert_eq!(s.color, colors[i], "colour of {n}");
            assert_eq!(s.icon, icons[i], "icon of {n}");
        }
        let mut seen: Vec<&str> = STAGES.iter().map(|s| s.icon).collect();
        seen.sort_unstable();
        seen.dedup();
        assert_eq!(seen.len(), 10, "ten different icons");
    }

    #[test]
    fn there_is_no_stage_above_ten() {
        assert_eq!(stage(0), None);
        assert_eq!(stage(11), None);
        assert_eq!(stage(1234), None);
        assert_eq!(stage(u32::MAX), None);
        assert_eq!(NEUTRAL, "#333333");
    }
}
