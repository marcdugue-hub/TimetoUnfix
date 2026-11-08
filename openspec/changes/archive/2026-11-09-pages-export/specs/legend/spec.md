## ADDED Requirements

### Requirement: Each exported page carries its own legend

The system SHALL draw, in the file of a page of an export of all pages (see "The All pages checkbox exports every page, one file each" in `export`), the legend of that page only, with the rows that the legend of that page derives from the shapes of that page (see "The legend belongs to its page"), exactly as the export of that page alone would draw it: the same header, the same rows, in the language of the document. The file of a page that holds no legend SHALL hold no legend, whatever the other pages hold. The legend of a page SHALL NOT list a symbol that only another page uses, and building the files SHALL NOT insert, move, select or change a legend on any page.

#### Scenario: The exported legend of a page ignores the other pages
- **WHEN** the first page holds a Governance Crew and a legend, the second page holds a Market Forum and a legend, and the user exports all pages as SVG
- **THEN** the file of the first page holds the header "Legend" and the row "Governance Crew" and no row "Market Forum", and the file of the second page holds the row "Market Forum" and no row "Governance Crew"

#### Scenario: A page without a legend exports none
- **WHEN** the first page holds a Governance Crew and a legend, the second page holds a Market Forum and no legend, and the user exports all pages as SVG
- **THEN** the file of the second page holds no legend and no text "Legend", and the file of the first page holds its legend

#### Scenario: A French document exports a French legend on every page
- **WHEN** a document whose language is French holds a legend and a Governance Crew on each of two pages, and the user exports all pages as SVG
- **THEN** each of the two files holds the header "Légende" and the row "Crew gouvernance", and no English name of the legend
