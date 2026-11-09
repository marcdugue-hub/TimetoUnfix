## ADDED Requirements

### Requirement: The shape style bar is named in both languages

The system SHALL name the shape style bar of `shapes` and every control and entry of it, in its accessible name and its tooltip, in the language of the interface, each from a key of its own in the dictionaries of both languages, which SHALL hold the same keys: the bar "Shape style" and "Style de la forme"; the stroke color button "Stroke color" and "Couleur du contour", and its palette "Stroke colors" and "Couleurs du contour"; the fill color button "Fill color" and "Couleur de remplissage", and its palette "Fill colors" and "Couleurs de remplissage"; the switch "No fill" and "Sans remplissage"; the thickness button "Thickness" and "Épaisseur", its palette "Thicknesses" and "Épaisseurs", and its entries "Thin", "Medium" and "Thick", and "Fine", "Moyenne" and "Épaisse"; the stroke style button "Line style" and "Style de trait", its palette "Line styles" and "Styles de trait", and its entries "Solid", "Dashed" and "Dotted", and "Continu", "Tirets" and "Pointillés"; the slider "Corner radius" and "Arrondi des angles". The swatches keep the names of the shared palette (see "The shape toolbar and the palette colors are named in both languages"), and the reset button keeps its name (see `text-box`). No name SHALL fall back to a key, and no word SHALL be drawn on a button of the bar; the only text the bar draws is the number of the radius, which is not translated. Switching the language SHALL rename the bar at once, SHALL keep it shown with the same selection and SHALL NOT change the document. The stored words (`solid`, `dashed`, `dotted`) and the test ids are not translated.

#### Scenario: The style bar follows the language
- **WHEN** the interface is in English, a rectangle is selected and the user reads the accessible names of the controls of its shape style bar, then switches to French and reads them again
- **THEN** they are "Stroke color", "Fill color", "No fill", "Thickness", "Line style" and "Corner radius", then "Couleur du contour", "Couleur de remplissage", "Sans remplissage", "Épaisseur", "Style de trait" and "Arrondi des angles", and the rectangle is still the only selected shape

#### Scenario: The entries of the thickness and the stroke style are named in both languages
- **WHEN** the interface is in French and the user opens the thickness palette and then the stroke style palette of a selected oval
- **THEN** the entries are named "Fine", "Moyenne" and "Épaisse", then "Continu", "Tirets" and "Pointillés", each with a tooltip of the same name

#### Scenario: The style bar words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the shape style bar, of its palettes and of their entries exists in both, with a non-empty value
