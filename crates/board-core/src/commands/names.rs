//! The names of the kinds in the two languages of the interface (change `agent-commands`, design
//! D13). The model holds no interface text and the command line has no page, so the names of
//! `src/i18n/en.ts` and `src/i18n/fr.ts` are copied here; a Vitest test fails on any drift.

/// `name_key` of the definitions, English name, French name.
pub const NAMES: &[(&str, &str, &str)] = &[
    (
        "kind.lifecycleBadge",
        "Lifecycle badge",
        "Badge de cycle de vie",
    ),
    ("kind.frame", "Frame", "Cadre"),
    ("kind.base", "Fully Integrated Base", "Base intégrée"),
    (
        "kind.baseStronglyAligned",
        "Strongly Aligned Base",
        "Base fortement alignée",
    ),
    (
        "kind.baseLooselyAligned",
        "Loosely Aligned Base",
        "Base faiblement alignée",
    ),
    (
        "kind.baseFullySegregated",
        "Fully Segregated Base",
        "Base fractionnée",
    ),
    (
        "kind.forumBusinessModel",
        "Business Model Forum",
        "Forum Business Model",
    ),
    (
        "kind.forumChannel",
        "Channel Forum",
        "Forum canal de distribution",
    ),
    (
        "kind.forumCustomerJourney",
        "Customer Journey Forum",
        "Forum expérience utilisateur",
    ),
    (
        "kind.forumFunctional",
        "Functional Forum",
        "Forum fonctionnel",
    ),
    ("kind.forumMarket", "Market Forum", "Forum marché"),
    (
        "kind.forumOrganizational",
        "Organizational Forum",
        "Forum organisationnel",
    ),
    ("kind.forumProduct", "Product Forum", "Forum produit"),
    ("kind.forumRegional", "Regional Forum", "Forum régional"),
    ("kind.forumSeasonal", "Seasonal Forum", "Forum saisonnier"),
    (
        "kind.forumTechnological",
        "Technological Forum",
        "Forum technologique",
    ),
    ("kind.turf", "Turf", "Turf"),
    (
        "kind.turfTeamOfTeams",
        "Team of Teams Turf",
        "Turf Team of Teams",
    ),
    ("kind.turfHouse", "House Turf", "Turf House"),
    (
        "kind.turfProductArea",
        "Product Area Turf",
        "Turf Product Area",
    ),
    (
        "kind.turfBusinessUnit",
        "Business Unit Turf",
        "Turf Business Unit",
    ),
    ("kind.crewBar", "Value Stream Crew", "Crew chaîne de valeur"),
    ("kind.crewGovernance", "Governance Crew", "Crew gouvernance"),
    ("kind.crewPlatform", "Platform Crew", "Crew plateforme"),
    (
        "kind.crewFacilitation",
        "Facilitation Crew",
        "Crew facilitation",
    ),
    (
        "kind.crewExperience",
        "Experience Crew",
        "Crew expérience client",
    ),
    (
        "kind.crewPartnership",
        "Partnership Crew",
        "Crew partenariats",
    ),
    (
        "kind.crewCapability",
        "Capability Crew",
        "Crew spécialistes",
    ),
    ("kind.avatar", "Avatar", "Avatar"),
    (
        "kind.avatarSlightlySmiling",
        "Slightly smiling avatar",
        "Avatar légèrement souriant",
    ),
    ("kind.avatarRobot", "Robot avatar", "Avatar robot"),
    ("kind.avatarLead", "Lead avatar", "Avatar Lead"),
    ("kind.avatarSmiling", "Smiling avatar", "Avatar souriant"),
    (
        "kind.starMaintenance",
        "Maintenance star",
        "Étoile Maintenance",
    ),
    (
        "kind.starImprovement",
        "Improvement star",
        "Étoile Amélioration",
    ),
    ("kind.starExtension", "Extension star", "Étoile Extension"),
    (
        "kind.starDisruption",
        "Disruption star",
        "Étoile Disruption",
    ),
    ("kind.teamSteady", "Steady Team", "Équipe stable"),
    ("kind.teamDynamic", "Dynamic Team", "Équipe dynamique"),
    ("kind.teamMission", "Mission Team", "Équipe à mission"),
    ("kind.teamLiquid", "Liquid Team", "Équipe fluide"),
    ("kind.image", "Image", "Image"),
    ("kind.card", "Card", "Carte"),
    ("kind.postIt", "Post-it", "Post-it"),
    ("kind.legend", "Legend", "Légende"),
    ("kind.text", "Text", "Texte"),
    ("kind.shapeOval", "Oval", "Ovale"),
    ("kind.shapeRect", "Rectangle", "Rectangle"),
    ("kind.shapeDiamond", "Diamond", "Losange"),
    ("kind.shapeTriangle", "Triangle", "Triangle"),
    ("kind.shapeStart", "Start", "Début"),
    ("kind.shapeSubprocess", "Subprocess", "Sous-processus"),
    ("kind.connector", "Connector", "Connecteur"),
];

/// The English and French names of a name key, or none for a key the table does not hold.
pub fn names(name_key: &str) -> Option<(&'static str, &'static str)> {
    NAMES
        .iter()
        .find(|(key, _, _)| *key == name_key)
        .map(|(_, en, fr)| (*en, *fr))
}

/// The name of the copy of a page, in the language of the document (change `agent-commands-board`,
/// design D11): the template `pages.copyName` of the dictionaries, English when none is chosen.
pub fn page_copy_name(name: &str, language: Option<&str>) -> String {
    let template = if language == Some("fr") {
        "{name} (copie)"
    } else {
        "{name} copy"
    };
    template.replace("{name}", name)
}
