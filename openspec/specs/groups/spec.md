# groups Specification

## Purpose

Lets the user keep shapes together as a group, possibly nested, so that a group is selected, moved, copied and deleted as one thing while a click can still go inside it to reach a single shape, and so that ungrouping gives the shapes back.

## Requirements

### Requirement: A group is the unit of the selection

The system SHALL treat a group as the unit of the selection. For a selected shape, its **unit group** SHALL be the largest group of its chain of groups whose every shape is selected: the outermost group in the usual case, or an inner group once the click has gone down to it. A group SHALL be a **selected group** when it is the unit group of at least one selected shape, whether it is outermost or inner, and the system SHALL treat every selected group as a group of the selection, whatever its level in its chain. A click on any shape of a group SHALL select every shape of its outermost group, and a click on a shape outside every group SHALL select that shape alone. A click on a shape whose selection is exactly the shapes of one group of that shape's chain SHALL go down one level: it SHALL select every shape of the next group of the chain that contains the clicked shape, and at the last level the shape alone, which is in no selected group. The level SHALL be read from the selection itself, compared with the chain of groups of the clicked shape, so that no other state records it. Holding Shift SHALL add every shape of the outermost group of the clicked shape to the selection, after the shapes selected before it, or remove every shape of it when all of them are selected, leaving the order of the other shapes as it was; whether Shift is held SHALL be read at the press, and the toggle SHALL happen when the press is released without a drag, since a press with Shift that moves 4 screen pixels or more starts an additive rectangle instead and neither toggles nor moves the shapes of the group (see "Selecting with a rectangle" in `board-interaction`). A rectangle or a lasso that reaches a shape of a group SHALL select every shape of its outermost group, live while the pointer moves, and a group SHALL leave the selection as a whole when the region no longer reaches any of its shapes, unless it was selected before the press and Shift was held. A selected group SHALL NOT add anything to the selection beyond its shapes: a member of a Base in the group is selected only when it belongs to the group as well. A click on empty canvas SHALL still clear the selection, and a selection that holds every shape of an inner group and no other shape of its outer group SHALL show that inner group as a selected group.

#### Scenario: A click on a shape of a group selects the whole group
- **WHEN** two Crew bars and a Turf form a group and the user clicks one of the bars
- **THEN** the two bars and the Turf are the selected shapes, and the selection holds no other shape

#### Scenario: A click on a shape outside every group selects the shape alone
- **WHEN** a Crew bar is in no group and the user clicks it
- **THEN** that bar is the only selected shape

#### Scenario: A click inside an already selected group goes down one level
- **WHEN** a group holds an inner group of two bars and a Turf, the user clicks one of the bars so that the whole group is selected, and clicks the same bar again
- **THEN** the two bars of the inner group are the selected shapes and the Turf is not

#### Scenario: A click at the last level selects the shape alone
- **WHEN** the inner group of two bars is selected and the user clicks one of its bars again
- **THEN** that bar is the only selected shape

#### Scenario: A click on a shape of an inner group selects the outermost group first
- **WHEN** a bar of an inner group is selected alone and the user clicks the other bar of the same inner group
- **THEN** every shape of the outermost group is selected

#### Scenario: A Shift-click adds the whole group at the end of the selection
- **WHEN** a free Crew bar is selected and the user Shift-clicks a shape of a group of two bars and a Turf
- **THEN** the selection holds the free bar first, then the two bars and the Turf of the group

#### Scenario: A Shift-click removes the whole group from the selection
- **WHEN** a free Crew bar and a group of two bars are selected and the user Shift-clicks one of the bars of the group
- **THEN** only the free bar remains selected

#### Scenario: A rectangle that reaches a shape selects its whole group
- **WHEN** the user drags a rectangle that crosses one bar of a group of two bars and a Turf
- **THEN** the two bars and the Turf are selected

#### Scenario: A region selection of a group is live
- **WHEN** the user drags a rectangle over one bar of a group and has not yet released the pointer
- **THEN** every shape of the group is already selected

#### Scenario: A group leaves the selection when the rectangle retreats
- **WHEN** the user drags a rectangle over one bar of a group, then moves the pointer back so that the rectangle no longer reaches any shape of the group, without releasing
- **THEN** no shape of the group is selected

#### Scenario: A lasso that reaches a shape selects its whole group
- **WHEN** the user draws a lasso loop around one bar of a group of two bars and a Turf
- **THEN** the two bars and the Turf are selected and the lasso selects nothing else

#### Scenario: A click on empty canvas clears a selected group
- **WHEN** a group is selected and the user clicks the canvas outside every shape
- **THEN** no shape is selected

### Requirement: A selected group is drawn with one dashed outline

The system SHALL draw the usual selection outline of every selected shape and, in addition, one dashed outline around the bounding box of each selected group (see "A group is the unit of the selection"), wherever that group sits in its chain: an outermost group and a descended inner group alike. The dashed outline SHALL be drawn in screen pixels so that its stroke keeps its width at every zoom and follows the camera. A group SHALL offer no resize handles. A group SHALL carry no text of its own: a double click SHALL open the text of the shape under the pointer, and Enter SHALL open the text of the only selected shape, as for any selection; with a group of several shapes selected Enter SHALL do nothing. A toolbar of a single shape (the avatar toolbar, the Base toolbar) SHALL show only when exactly one shape is selected.

#### Scenario: A selected group draws one dashed outline around its box
- **WHEN** a group of two bars and a Turf is selected
- **THEN** each of the three shapes draws its own selection outline and one dashed outline is drawn around the box that holds the three shapes

#### Scenario: Each selected outermost group draws its own dashed outline
- **WHEN** two separate groups are selected with a click and a Shift-click
- **THEN** two dashed outlines are drawn, one around the box of each group

#### Scenario: A selected inner group draws its own dashed outline
- **WHEN** an outer group holds an inner group of two bars and a Turf, and the user clicks one of the bars twice so that the inner group is selected
- **THEN** the two bars draw their per-shape outlines, one dashed outline is drawn around the box of the two bars only, and the Turf draws no outline

#### Scenario: A dashed outline keeps its width at every zoom
- **WHEN** a group is selected at 100 % zoom and the user zooms to 200 %
- **THEN** the dashed outline is still drawn around the group and its stroke is still one screen pixel wide

#### Scenario: A selected group offers no resize handles
- **WHEN** a group is selected
- **THEN** no resize handle is drawn and a press near the edge of one of its shapes moves the group instead of resizing it

#### Scenario: Enter with a group selected opens nothing
- **WHEN** a group of two Post-its is selected and the user presses Enter
- **THEN** no text is open for editing

#### Scenario: A double click inside a group opens the text of the shape under the pointer
- **WHEN** a Post-it belongs to a selected group and the user double-clicks it
- **THEN** the Post-it is open for editing and it is the only selected shape

#### Scenario: The toolbar of a single shape is hidden for a group
- **WHEN** a group holding an avatar and a Crew bar is selected
- **THEN** the avatar toolbar is not shown

### Requirement: Grouping the selection

The system SHALL create one group from two or more selected units when the user presses Cmd+G on macOS or Ctrl+G elsewhere, or the Group button of the composition palette — the one Group/Ungroup button of the palette while it shows Group (see `selection-composition`). The units SHALL be, for each selected shape, its unit group — the outermost group in the usual case, an inner group when the user has gone down to it — or the shape itself when no group qualifies. Every unit SHALL become a direct child of the new group: a shape by its group, an existing group by its parent, so that an existing group becomes a child of the new one. Grouping SHALL NOT move a shape, change its membership of a Base, or change its place in the paint order, and the selection SHALL keep exactly the shapes it had, now inside the new group, in the same order. Grouping SHALL be one undo step. With fewer than two units it SHALL do nothing and SHALL NOT add an undo step. The page SHALL keep the browser from reacting to the shortcut.

#### Scenario: Grouping two shapes makes one group
- **WHEN** the user selects two free Crew bars and presses the group shortcut
- **THEN** the document holds one group that has both bars as its direct children, and both bars keep their position and size

#### Scenario: Grouping keeps the same shapes selected
- **WHEN** the user selects two free Crew bars and presses the group shortcut
- **THEN** the two bars are still the selected shapes, in the same order as before

#### Scenario: Grouping a group and a shape nests the group
- **WHEN** the user selects a group of two bars with a click, Shift-clicks a free Turf, and presses the group shortcut
- **THEN** a new group holds the first group and the Turf as its direct children, and a click on one of the bars selects the two bars and the Turf

#### Scenario: A descended inner group is grouped with another unit
- **WHEN** an outer group holds an inner group of two bars and two other shapes, the user clicks a bar twice so that the inner group is selected, Shift-clicks a free Turf, and presses the group shortcut
- **THEN** a new group holds the inner group and the Turf as its direct children, the outer group keeps its two other shapes, and the two bars and the Turf are still selected

#### Scenario: A group may mix a Base, its member and a free shape
- **WHEN** the user groups a Base that holds a Crew bar as a member with a Turf
- **THEN** the group holds the Base and the Turf, the Crew bar still belongs to the Base, and it belongs to no group

#### Scenario: The Group button of the palette creates the group
- **WHEN** two Crew bars are selected and the user presses the Group button of the composition palette
- **THEN** the document holds one group that has both bars as its direct children

#### Scenario: Grouping is one undo step
- **WHEN** the user groups two Crew bars and presses undo once
- **THEN** the document holds no group, both bars are free again, and the history holds no other step

#### Scenario: Redo gives the same group back
- **WHEN** the user groups two Crew bars, undoes, and redoes
- **THEN** the group is back with the same id and the same two shapes

#### Scenario: Grouping fewer than two units does nothing
- **WHEN** one Crew bar is selected and the user presses the group shortcut
- **THEN** the document holds no group and the history holds no new step

#### Scenario: Grouping does not change the paint order
- **WHEN** the user groups two Crew bars
- **THEN** the shapes are drawn in the same order as before the group

#### Scenario: Grouping does not ask the browser to find
- **WHEN** the user presses the group shortcut
- **THEN** the key event is canceled by the page

### Requirement: Ungrouping the selection

The system SHALL remove one level of grouping when the user presses Cmd+Shift+G on macOS or Ctrl+Shift+G elsewhere, or the Ungroup button of the composition palette — the one Group/Ungroup button of the palette while it shows Ungroup (see `selection-composition`). For each selected group, outermost or inner, that group alone SHALL be removed and its direct children — shapes or groups — SHALL be freed to the parent of that group: no group when it was outermost, its outer group when it was inner, so that a child group keeps its own shapes, an outer group keeps its other children, and every shape of the freed children SHALL stay selected. Only one level of each selected group SHALL be removed. Ungrouping SHALL be one undo step. With no selected group it SHALL do nothing and SHALL NOT add an undo step. Grouping and ungrouping SHALL do nothing while a gesture runs or a shape is open for editing, and the page SHALL keep the browser from reacting to the shortcut. The one button of the palette SHALL NOT ungroup a group that is selected with another unit: the palette shows Group there, and Cmd/Ctrl+Shift+G SHALL remain the way to ungroup such a selection.

#### Scenario: Ungrouping frees the shapes
- **WHEN** a group of two Crew bars is selected and the user presses the ungroup shortcut
- **THEN** the document holds no group, both bars are free, they are still selected, and they have not moved

#### Scenario: Ungrouping removes one outer level only
- **WHEN** a group of an inner group of two bars and a Turf is selected and the user presses the ungroup shortcut
- **THEN** the inner group still holds the two bars as its direct children, the Turf is free, and the three shapes are selected

#### Scenario: Ungrouping a descended inner group frees its children
- **WHEN** an outer group holds an inner group of two bars and two other shapes, the user clicks a bar twice so that the inner group is selected, and presses the ungroup shortcut
- **THEN** the inner group is gone, the two bars are direct children of the outer group, the outer group still holds its two other shapes, the two bars are still selected, the two other shapes are not, and no shape has moved

#### Scenario: Ungrouping needs a whole selected group
- **WHEN** one bar of a group is selected alone with a second click and the user presses the ungroup shortcut
- **THEN** the group is unchanged and the history holds no new step

#### Scenario: The Ungroup button of the palette removes the group
- **WHEN** one group is selected, the composition palette shows the Ungroup button, and the user presses it
- **THEN** the document holds no group and the shapes of the group are still selected

#### Scenario: Ungrouping is one undo step
- **WHEN** the user ungroups a group of two Crew bars, presses undo once, and then redoes
- **THEN** the undo gives the group back with the same id and its two shapes, and one redo removes it again

#### Scenario: Ungrouping with nothing to ungroup does nothing
- **WHEN** a free Crew bar is selected and the user presses the ungroup shortcut
- **THEN** the document is unchanged and the history holds no new step

### Requirement: A group keeps at least two children

The system SHALL keep every group at two direct children or more, a child being a shape or a group. After any operation that can leave a group short — a deletion, a cut, a paste, a duplicate, or a fragment that holds part of a group — the system SHALL normalize the document: a group left with fewer than two children SHALL be dissolved, each of its children taking the place of the group as a direct child of the group's parent, or of no group when it had no parent, and a group with no child SHALL be removed. Normalization SHALL belong to the undo step of the operation that caused it, and it SHALL NOT move a shape, change its membership of a Base, or change the paint order. A group created by a Group command SHALL always have two children or more.

#### Scenario: Deleting a shape of a group dissolves a group left with one child
- **WHEN** a group holds two Crew bars, one of the bars is selected alone with a second click, and the user presses Delete
- **THEN** the bar is gone, the other bar belongs to no group, and the document holds no group

#### Scenario: Undo of a deletion gives the dissolved group back
- **WHEN** the user deletes one of the two bars of a group, presses undo once, and then redoes
- **THEN** the undo gives the bar and the group back with the same id and both bars, and one redo deletes the bar and the group again

#### Scenario: Cutting a shape of a group dissolves a group left with one child
- **WHEN** a group holds two Crew bars, one of the bars is selected alone with a second click, and the user presses the cut shortcut
- **THEN** the bar is gone, the other bar belongs to no group, and the clipboard holds a copy of the cut bar

#### Scenario: Deleting every shape of a group removes its groups
- **WHEN** a group of two bars is selected and the user presses Delete
- **THEN** the two bars are gone and the document holds no group

#### Scenario: A pasted fragment does not create a group of one child
- **WHEN** the clipboard holds a copy of one shape whose group is not part of the copy and the user pastes it
- **THEN** the pasted shape belongs to no group and the document holds no new group

### Requirement: Moving a group moves all of its shapes

The system SHALL move every shape of a selected group by the same offset when the user presses any of its shapes and drags without Shift and without Alt, as it moves a multi-selection; a press with Shift starts an additive rectangle and a press with Alt starts a duplicate (see `board-interaction`), and neither moves the group. A Base in the group SHALL carry its members, a shape of the group that is also a member of a Base in the group SHALL NOT be moved twice, the membership of a Base after the drop SHALL be the membership the existing move leaves, and the drag SHALL be one undo step. Pressing Escape during the drag SHALL put every shape of the group back where it was. Grouping and ungrouping SHALL NOT move a shape, and merely selecting a group SHALL NOT move it.

#### Scenario: Dragging a group moves every shape of the group
- **WHEN** a group of two Crew bars and a Turf is selected and the user drags one of the bars 100 document units to the right and 40 down
- **THEN** the two bars and the Turf have moved by exactly 100 to the right and 40 down

#### Scenario: A Base in a group carries its members with it
- **WHEN** a group holds a Base with a Crew bar as a member and a Turf, and the user drags one of the shapes of the group 60 units to the right
- **THEN** the Base, its Crew bar and the Turf have moved by exactly 60 units

#### Scenario: A member of a Base in a group is not moved twice
- **WHEN** a group holds a Base and a Crew bar that is its member, and the user drags the group 50 units down
- **THEN** the Crew bar has moved by exactly 50 units down, like the Base

#### Scenario: Escape puts every shape of the group back
- **WHEN** the user drags a group and presses Escape while the pointer is still down
- **THEN** every shape of the group is back at its position from before the drag

#### Scenario: Dragging a group is one undo step
- **WHEN** the user drags a group of three shapes and presses undo once
- **THEN** the three shapes are back at their positions from before the drag and the history holds no other step

#### Scenario: Selecting a group does not move it
- **WHEN** the user clicks a shape of a group and releases without moving the pointer
- **THEN** every shape of the group keeps its position

### Requirement: A group belongs to one page

The system SHALL keep every group on one page: a group holds shapes of that page only, a group of a page is nested only in a group of the same page, and grouping, ungrouping and the click that descends a group act on the groups of the current page. Group ids SHALL come from the one counter of the document and be unique across the pages. A group SHALL be deleted with its page and copied with its page (see "Duplicating a page" in `pages`), the copy getting new group ids. Grouping and ungrouping SHALL be one undo step on the page they were made on (see "An undo or a redo of a step of another page makes that page current" in `undo-redo`).

#### Scenario: A group stays on its page
- **WHEN** the user groups two Crew bars on the second page and switches to the first page
- **THEN** the first page holds no group, and a click on a shape of the first page selects that shape alone

#### Scenario: Group ids are unique across the pages
- **WHEN** the user groups two bars on the first page, and two bars on the second page
- **THEN** the two groups have different ids

#### Scenario: Deleting a page deletes its groups
- **WHEN** the user groups two bars on the second page and deletes that page
- **THEN** the document holds no group

#### Scenario: Undoing a grouping made on another page
- **WHEN** the user groups two bars on the first page, switches to the second page and presses undo once
- **THEN** the first page is current and its two bars belong to no group

### Requirement: A free shape is grouped like any shape

The system SHALL let the user group, ungroup, select, move, copy and delete the free shapes of `shapes` with the rules of this capability, as any shape: a free shape MAY be grouped with other free shapes, with free elements and with unFIX elements; a click on it selects its whole group; a drag of the group moves it with the group, as one undo step; grouping SHALL NOT change its parent, its place in the paint order or its style. A double click on a free shape of a selected group SHALL open its text, as for any shape of a group.

#### Scenario: Two free shapes grouped move together
- **WHEN** the user selects an oval and a rectangle, presses the group shortcut, and drags the oval 80 pixels to the right
- **THEN** the oval and the rectangle have both moved by 80 document units, and one undo puts both back

#### Scenario: A click on a grouped free shape selects its group
- **WHEN** a diamond and a Crew bar form a group and the user clicks the diamond
- **THEN** the diamond and the Crew bar are the selected shapes

#### Scenario: A double click edits a free shape of a group
- **WHEN** a triangle belongs to a selected group and the user double clicks it and types "Risk"
- **THEN** the triangle is open for editing, it is the only selected shape, and it holds "Risk"

### Requirement: A connector is grouped like any shape

The system SHALL let the user group, ungroup, select, move, copy and delete a connector (see `connectors`) with the rules of this capability, as any shape: a connector MAY be grouped with other connectors, with free elements and with unFIX elements; a click on its line selects its whole group; grouping SHALL NOT change its ends, its route or its place in the paint order. A group moved by a drag SHALL move the free ends of its connectors with it, as a move of a connector does (see "Moving a connector moves its free ends only" in `connectors`), and SHALL keep each attached end on its anchor: an end attached to a shape of the group follows that shape, and an end attached to a shape outside the group stays on that shape, the route being computed again. The move SHALL be one undo step.

#### Scenario: A connector grouped with its elements moves with them
- **WHEN** two rectangles and the connector that joins them form a group, the magnet is off, and the user drags one rectangle 80 pixels to the right at 100 % zoom
- **THEN** both rectangles and every point of the route have moved 80 document units to the right, both ends are still attached, and one undo puts the three back

#### Scenario: A click on a grouped connector selects its group
- **WHEN** a connector and a Crew bar form a group and the user clicks the line of the connector
- **THEN** the connector and the Crew bar are the selected shapes

#### Scenario: An end attached outside the group stays on its element
- **WHEN** a rectangle A and the connector from A to a rectangle B form a group, B is not in it, and the user drags A 100 pixels down with the magnet off
- **THEN** the connector still starts on the anchor of A and still ends on the anchor of B, which has not moved
