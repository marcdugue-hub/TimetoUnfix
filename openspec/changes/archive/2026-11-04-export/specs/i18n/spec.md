# Spec Delta

## ADDED Requirements

### Requirement: The export is named in both languages

The system SHALL write, in the language of the interface (see "The interface speaks French or English") and with the same rules as the rest of the interface (no visible word on a button of the top bar, no key shown instead of a text): the accessible name and the tooltip of the Export button ("Export" in English, "Exporter" in French), the tooltip of the button while the document is empty ("Nothing to export" and "Rien à exporter"), the title of the Export dialog ("Export" and "Exporter"), the names of its controls (Format "Format" and "Format", Scale "Scale" and "Échelle", Background "Background" and "Fond", Grid "Grid" and "Grille"), the names of the formats ("SVG" and "PNG" in both languages), the scales ("x1", "x2" and "x4" in both languages), its Export and Cancel buttons ("Export" and "Cancel" in English, "Exporter" and "Annuler" in French), the line that shows the size of a PNG ("Size: 800 × 400 px" and "Taille : 800 × 400 px"), the message of a PNG that is too large ("This size is too large for a PNG (over 16,384 pixels on a side or 100 megapixels). Choose a smaller scale or SVG." and "Cette taille est trop grande pour un PNG (plus de 16 384 pixels de côté ou 100 mégapixels). Choisissez une échelle plus petite ou le SVG."), the message of an export that could not be written ("The export could not be written." and "L'export n'a pas pu être écrit.", preceded by the name of the file, which is content and is not translated), the label of the Export row of the Shortcuts tab (see `help-dialog`) and the group "Files" it belongs to. The entry of the File menu and the title and the two filter names of the native save dialog ("SVG image" and "PNG image", "Image SVG" and "Image PNG") SHALL follow the language of the window (see `desktop-shell`). The names and the messages SHALL follow a change of language at once, without a reload, an open Export dialog included, and the two dictionaries SHALL hold the same keys. The document and the file SHALL hold none of these texts (see "The document holds no interface text"): the choices of the export hold codes (`svg`, `png`, a number, two booleans) and no label. The exported file SHALL hold the texts of the shapes and, for the legend, the names of the rows in the language of the document, and no other text of the interface.

#### Scenario: The Export button is named in French
- **WHEN** the board is opened on a new document with a French locale
- **THEN** the accessible name of the Export button is "Exporter"

#### Scenario: The Export button is named in English
- **WHEN** the board is opened on a new document with an English locale
- **THEN** the accessible name of the Export button is "Export"

#### Scenario: The empty tooltip is written in both languages
- **WHEN** the board is empty and the interface is in English and then in French
- **THEN** the tooltip of the disabled Export button reads "Nothing to export" and then "Rien à exporter"

#### Scenario: The dialog is written in both languages
- **WHEN** the Export dialog is open in English and the user switches to French
- **THEN** its title, its controls, its toggles and its buttons are written in French at once, and the dialog is still open with the same choices

#### Scenario: The too large message is written in both languages
- **WHEN** a PNG is too large for its scale, in English and then in French
- **THEN** the message reads "This size is too large for a PNG (over 16,384 pixels on a side or 100 megapixels). Choose a smaller scale or SVG." and then "Cette taille est trop grande pour un PNG (plus de 16 384 pixels de côté ou 100 mégapixels). Choisissez une échelle plus petite ou le SVG."

#### Scenario: The write failure message is written in both languages
- **WHEN** the host fails to write an export named `Plan 2027.png`, in English and then in French
- **THEN** the alert reads "Plan 2027.png: The export could not be written." and then "Plan 2027.png: L'export n'a pas pu être écrit."

#### Scenario: The desktop menu entry and the native dialog follow the window
- **WHEN** in the desktop app a window whose document records French is focused and the user chooses the Export entry
- **THEN** the entry is written "Exporter", and the native save dialog is titled "Exporter" with the filter names "Image SVG" or "Image PNG"

#### Scenario: The document holds no export text
- **WHEN** the same export choices are confirmed in French and in English and each `document.json` is read
- **THEN** the two `export` fields are identical and hold no label

#### Scenario: The export keys exist in both dictionaries
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and every key of the export has a text in both
