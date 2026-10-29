# Spec Delta

## MODIFIED Requirements

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated. The name of a kind (the tooltip and accessible name of its tile, and the accessible name of its button in a toolbar) SHALL contain the unFIX term of its family, Base, Crew, Forum or Turf, in both languages, except the four Investment Horizon stars, the lifecycle badge, the four teaming options and the legend, which are annotations and not shapes of those families and whose names carry the name of their horizon, of their stage, of their option or of the legend (see "The Investment Horizon stars and the Annotations group are named in both languages", "The lifecycle badge and its stages are named in both languages", "The teaming options are named in both languages" and "The legend is named in both languages"); the words that qualify the type (Governance, Regional, Strongly Aligned, Team of Teams, House, Product Area, Business Unit...) are translated only where `unfix/` gives an established French term, and are otherwise kept in English. The four Turf types SHALL therefore be named with the type words of `unfix/05-base-turf-gouvernance.md` in both languages, and only the place of the word Turf SHALL follow the grammar of the language.

#### Scenario: Base and Turf keep their names
- **WHEN** the interface is in French
- **THEN** the name of the Strongly Aligned Base tile contains "Base", and the name of the Turf tile contains "Turf"

#### Scenario: Crew keeps its name inside a translated phrase
- **WHEN** the interface is in French
- **THEN** the name of the Governance Crew tile contains the word "Crew"

#### Scenario: Forum keeps its name
- **WHEN** the interface is in French
- **THEN** the name of the Regional Forum tile contains the word "Forum"

#### Scenario: The Turf type names keep the term
- **WHEN** the interface is in French and then in English
- **THEN** each of the four Turf type names contains the word "Turf", and the type words Team of Teams, House, Product Area and Business Unit are kept in English

#### Scenario: Every kind has a different name
- **WHEN** the interface is in English or in French
- **THEN** the 28 palette tiles have 28 different names, and the 42 kinds have 42 different names

## ADDED Requirements

### Requirement: The legend is named in both languages

The system SHALL show, in French or in English following the language of the interface, which is the language of the document (see "The interface speaks French or English"), and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the accessible name and the tooltip of the Legend button, the header of the legend, the line of an empty legend, the name of the Base marker row and the name of the Lead row. The legend SHALL be named "Legend" in English and "Légende" in French, in its button, in its header and as the accessible name and the tooltip of the shape on the board, from the one key of its kind. The empty line SHALL read "No symbol yet" in English and "Aucun symbole" in French, the Base marker row "Base marker" and "Marqueur de Base", and the Lead row "Lead" in both. The name of every other row SHALL be the name that the interface gives to its kind in the same language, so that the legend, the tiles and the toolbars never name one symbol two ways: the French names of the Crews, the Forums, the Bases and the stars are those of the French cards, as the dictionaries hold them, and the unFIX terms stay in English (see "unFIX terms are not translated"). The row of a lifecycle number from 1 to 10 SHALL read "Stage 3: Formation" in English and "Étape 3 : Constitution" in French, the number followed by the stage name of the dictionaries, and the row of a number above 10 SHALL read "Stage 12" and "Étape 12". Switching the language SHALL relabel the legend at once and SHALL change nothing else in the document. The names are interface text: the document and the file SHALL hold none of them (see "The document holds no interface text").

#### Scenario: The Legend button is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the Legend button is named "Legend" then "Légende", with a tooltip of the same name, and its name differs from the name of every other button of the palette

#### Scenario: The header and the empty line are named in both languages
- **WHEN** the user inserts a legend on an empty board in English and then switches to French
- **THEN** the header reads "Legend" and the line reads "No symbol yet", then the header reads "Légende" and the line reads "Aucun symbole"

#### Scenario: The rows are named like the tiles
- **WHEN** a document holds a Governance Crew and a Market Forum with a legend, in English and then in French
- **THEN** the two rows are named "Governance Crew" and "Market Forum", then "Crew gouvernance" and "Forum marché", the same names as their tiles

#### Scenario: The marker rows are named in both languages
- **WHEN** a document holds a marker, a Lead avatar and a legend, in English and then in French
- **THEN** the two rows are named "Lead" and "Base marker", then "Lead" and "Marqueur de Base"

#### Scenario: A stage row carries its number and its name
- **WHEN** a document holds lifecycle badges 3 and 12 and a legend, in English and then in French
- **THEN** the two rows are named "Stage 3: Formation" and "Stage 12", then "Étape 3 : Constitution" and "Étape 12"

#### Scenario: Switching the language relabels the legend
- **WHEN** a document holds a Strongly Aligned Base and a legend in English and the user switches to French
- **THEN** the header and the row are relabeled at once, the legend is still on the board with the same place and the same size, and the document holds no row text

#### Scenario: The legend is named on the board
- **WHEN** a document holds a legend and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the legend shape are "Legend" then "Légende"
