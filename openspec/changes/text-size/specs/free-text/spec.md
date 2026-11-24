## ADDED Requirements

### Requirement: An imposed text size replaces the size of both modes of a free text

The system SHALL draw the text of a free text that holds an imposed text size (see "An imposed text size is fixed and never fitted" in `text-style`) at that size, with the line height of 1.3, in both of its modes, and SHALL keep the rules of each mode with that size in place of its own. In the **auto mode** the size SHALL replace the fixed 16: the text wraps at the stored width, and the height stored in the document SHALL equal the height of the wrapped text at that size, from one line at that size up, growing and shrinking with the text, the width and the size. In the **fit mode** the size SHALL replace the fitted size: the box stays as the user dragged it, and when the text does not fit in it at that size its height SHALL grow down to hold it, the top edge staying where it is, and SHALL never shrink back when the text is erased or a smaller size is chosen. Choosing or removing a size SHALL NOT change the layout mode of the free text. The change of height that a choice of size gives SHALL belong to the undo step of that choice. Removing the size with Auto SHALL give the mode back its own size, 16 in the auto mode, the fit in the fit mode.

#### Scenario: An auto free text at an imposed size follows its text
- **WHEN** the user types "Plan" in a free text 200 wide and gives it the size 30
- **THEN** "Plan" is drawn at 30, the free text is still in the auto mode, and its height is 39 units, one line of 30 with a line height of 1.3

#### Scenario: An auto free text grows and shrinks with its imposed size
- **WHEN** a free text 200 wide holds a sentence of ten words on one line, the user gives it the size 40, then the size 10
- **THEN** the sentence wraps on several lines and the free text is taller after the first choice, and the height is one line of 10, 13 units, after the second

#### Scenario: A fitted free text grows when its imposed size does not fit
- **WHEN** a free text in the fit mode 200 by 60 holds a sentence of twenty words and the user gives it the size 30
- **THEN** the text is drawn at 30, the free text is taller than 60 and holds the whole text, its top edge has not moved, and it is still in the fit mode

#### Scenario: A fitted free text does not shrink with a smaller size
- **WHEN** a free text in the fit mode has grown to hold its text at the size 30 and the user gives it the size 10
- **THEN** the text is drawn at 10 and the height of the free text is the same as before

#### Scenario: Auto gives an auto free text its 16 back
- **WHEN** a free text in the auto mode holding "Plan" has the size 30 and the user presses Auto
- **THEN** "Plan" is drawn at 16 and the height of the free text is 20.8 units

### Requirement: The free text toolbar holds the text size control

The system SHALL hold, in the text toolbar of a free text, the text size control of `text-style` right after the text color button (see "The Post-it toolbar holds the text size control" in `post-it`); its placeholder SHALL be 16 for a free text in the auto mode that holds no size, and the fitted size for one in the fit mode.

#### Scenario: The free text toolbar holds the size control
- **WHEN** the user clicks a free text holding "Plan" that is not open for editing
- **THEN** its toolbar holds the font button, the text color button and the text size control, in that order, and the field is empty with the placeholder 16
