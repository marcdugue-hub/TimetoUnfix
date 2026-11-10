## ADDED Requirements

### Requirement: The connector style bar is named in both languages

The system SHALL name the connector style bar of `connectors` and every control and entry of it, in its accessible name and its tooltip, in the language of the interface, each from a key of the dictionaries of both languages, which SHALL hold the same keys: the bar "Connector style" and "Style du connecteur"; the line color button "Line color" and "Couleur du trait", and its palette "Line colors" and "Couleurs du trait"; the start arrowhead button "Start arrowhead" and "Pointe de départ", and its palette "Start arrowheads" and "Pointes de départ"; the end arrowhead button "End arrowhead" and "Pointe d'arrivée", and its palette "End arrowheads" and "Pointes d'arrivée"; the head entries "None", "Open arrow", "Filled triangle", "Filled circle" and "Filled diamond", and "Aucune", "Flèche ouverte", "Triangle plein", "Rond plein" and "Losange plein"; the path button "Path" and "Tracé", its palette "Paths" and "Tracés", and its entries "Right angle", "Straight" and "Curve", and "Angle droit", "Ligne droite" and "Courbe". The dash style button, its palette and its entries SHALL keep the names of the stroke style of the shape style bar (see "The shape style bar is named in both languages"): "Line style", "Line styles", "Solid", "Dashed" and "Dotted", and "Style de trait", "Styles de trait", "Continu", "Tirets" and "Pointillés". The swatches keep the names of the shared palette (see "The shape toolbar and the palette colors are named in both languages"). No name SHALL fall back to a key, and no word SHALL be drawn on a button of the bar. Switching the language SHALL rename the bar at once, SHALL keep it shown with the same selection and SHALL NOT change the document. The stored words (`none`, `arrow`, `triangle`, `circle`, `diamond`, `elbow`, `straight`, `curve`, `solid`, `dashed`, `dotted`) and the test ids are not translated.

#### Scenario: The connector style bar follows the language
- **WHEN** the interface is in English, a connector is selected and the user reads the accessible names of the controls of its connector style bar, then switches to French and reads them again
- **THEN** they are "Line color", "Line style", "Start arrowhead", "End arrowhead" and "Path", then "Couleur du trait", "Style de trait", "Pointe de départ", "Pointe d'arrivée" and "Tracé", and the connector is still the only selected shape

#### Scenario: The heads and the paths are named in both languages
- **WHEN** the interface is in French and the user opens the end arrowhead palette and then the path palette of a selected connector
- **THEN** the entries are named "Aucune", "Flèche ouverte", "Triangle plein", "Rond plein" and "Losange plein", then "Angle droit", "Ligne droite" and "Courbe", each with a tooltip of the same name

#### Scenario: The connector style bar words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the connector style bar, of its palettes and of their entries exists in both, with a non-empty value
