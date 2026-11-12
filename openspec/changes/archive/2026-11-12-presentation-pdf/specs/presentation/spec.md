## ADDED Requirements

### Requirement: The sequence gives the pages of the PDF of the presentation

The system SHALL take the order of the pages of a PDF of the presentation (see "The Presentation scope gives one page per slide" in `export`) from the sequence of slides as it is when the user confirms the Export dialog: a reorder in the panel, by a drag or by Move up and Move down, SHALL change the order of the pages, an undo or a redo of a reorder SHALL give the order it restores, a frame that the document lost SHALL give no page, and a frame that the document gained SHALL give the last page. Renaming a slide SHALL change no page of the file, since the name of a frame is not drawn. Exporting the presentation SHALL NOT change the sequence, the transition or the panel: an open panel SHALL stay open with the same rows, and the export SHALL add no undo step.

#### Scenario: Desktop: a reordered sequence is the order of the PDF
- **WHEN** in the desktop app a page holds the frames "A", "B" and "C", created in that order, holding the Post-its "One", "Two" and "Three", the user opens the Presentation panel, selects the row of "C", presses Move up twice, and exports the presentation as a PDF
- **THEN** the file holds three pages whose texts hold "Three", "One" and "Two" in that order, and the panel is still open and lists "C", "A", "B"

#### Scenario: Desktop: an undone reorder gives back the order of the PDF
- **WHEN** in the desktop app the same document is reordered to "C", "A", "B", the user presses undo once, and exports the presentation as a PDF
- **THEN** the file holds three pages whose texts hold "One", "Two" and "Three" in that order
