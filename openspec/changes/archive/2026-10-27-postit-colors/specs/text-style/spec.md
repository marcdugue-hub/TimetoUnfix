# Spec Delta

## ADDED Requirements

### Requirement: The fill color of a Post-it is chosen apart from its font and text color

The system SHALL keep the fill color of a Post-it (see "A Post-it takes one of six colors" in
`post-it`) apart from its font and from its text color: the Color sub-menu of the Post-it toolbar
SHALL NOT change the font nor the text color, the Font and the Text color sub-menus SHALL NOT
change the fill, and the text SHALL keep the color of its kind, `#1f1f1f`, on every fill until the
user chooses another text color. The three choices SHALL be held apart in the document and in the
file (see `document-file`), each SHALL be one undo step of its own (see `undo-redo`), the palette
of the fill SHALL NOT offer the twelve text colors and Automatic, and the text color palette SHALL
NOT offer the six colors of a Post-it.

#### Scenario: A fill choice keeps the font and the text color
- **WHEN** a Post-it holding "Plan" in Caveat with the text color Plum is given the Green color
- **THEN** its text is still drawn in Caveat and `#7a487c`

#### Scenario: A text color choice keeps the fill
- **WHEN** a Post-it drawn Blue is given the text color Plum
- **THEN** the Post-it is still drawn blue and the document still holds its color

#### Scenario: The fill of a Post-it is not a text color
- **WHEN** a Post-it is given the Orange color and the user opens its text color palette
- **THEN** its text is drawn `#1f1f1f`, the document holds no text color for it, the Automatic swatch is the only one shown as pressed, and the palette holds twelve swatches and no Orange one
