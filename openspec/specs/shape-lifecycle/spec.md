# shape-lifecycle Specification

## Purpose
Defines how the user brings shapes into a document and removes them: the palette and the armed creation tool, where a created shape sits in the document, how deletion works, and how ids are issued so that the same session always gives the same document.

## Requirements

### Requirement: Creating a shape with an armed tool

The system SHALL offer a palette with one button per kind that the palette shows (see `shape-definitions`). Choosing a kind SHALL arm the creation tool for that kind and mark its button as pressed; only one tool is armed at a time, and choosing another kind replaces the armed one. Choosing the kind that is already armed SHALL disarm the tool and unmark its button, exactly as Escape does: a second press on a pressed tile SHALL leave no tool armed and SHALL create nothing. While a tool is armed, a click on the canvas SHALL create exactly one shape of that kind, centered on the pointer, with the default size of its kind, and SHALL NOT select or move whatever lies under the pointer, including a shape. A click is a press released before the pointer moved 4 screen pixels. After the creation the tool SHALL be disarmed and the new shape SHALL be the only selected shape. A press that moves 4 screen pixels or more SHALL create nothing and SHALL leave the tool armed, unless the definition of the armed kind says that it is drawn by a drag: the press and the pointer then set two opposite corners of the box of the new shape, which is drawn as the pointer moves and created at the release as one undo step, with the tool disarmed and the new shape selected (see "A drag with a shape tool draws the shape" in `shapes`); the free shapes of `shapes` are drawn by a drag, as is the frame under the rules of `frames`. Escape SHALL disarm the tool without creating anything. The creation SHALL be exact at every zoom level and camera position: the center of the shape is the document point under the pointer. While the magnet is on (see `grid-snap`), the top-left corner of the created shape SHALL land on the nearest grid point instead, and the placement rule of `base-non-overlap` SHALL then apply and SHALL win over the magnet. Creating a shape SHALL be one undo step; arming, disarming and pressing a pressed tile SHALL NOT. A created Base whose place the placement rule of `base-non-overlap` changes SHALL still be one creation: it SHALL be the only selected shape, the step SHALL hold the place found, and redo SHALL give back that place without running the search again.

#### Scenario: Choosing a kind arms the tool
- **WHEN** the user chooses the Crew bar button in the palette
- **THEN** that button is pressed and no other palette button is pressed

#### Scenario: Choosing another kind replaces the tool
- **WHEN** the user chooses the Crew bar button and then the Turf button
- **THEN** only the Turf button is pressed

#### Scenario: A click creates a shape centered on the pointer
- **WHEN** the user arms the Crew bar tool and clicks the empty canvas at a given point
- **THEN** the document holds one more shape, of kind Crew bar, at the default size of that kind, whose center is the document point of the click

#### Scenario: Creation is exact when the camera is moved and zoomed
- **WHEN** the camera is at 200 % zoom after a scroll, and the user arms the Crew bar tool and clicks a point of the canvas
- **THEN** the center of the new shape is the document point under the pointer, within one hundredth of a document unit

#### Scenario: The tool disarms and the new shape is selected
- **WHEN** the user arms a tool and clicks the canvas
- **THEN** no palette button is pressed and the new shape is the only selected shape, with a selection outline drawn

#### Scenario: A click on an existing shape creates instead of selecting
- **WHEN** the user arms the Crew bar tool and clicks the outline of a Base
- **THEN** a new shape is created and the Base is not selected

#### Scenario: A press that becomes a drag creates nothing
- **WHEN** the user arms a tool of a kind that is not drawn by a drag, such as the Crew bar, presses on the canvas, moves the pointer 40 pixels and releases
- **THEN** the document is unchanged and the tool is still armed

#### Scenario: Escape disarms the tool
- **WHEN** the user arms a tool, presses Escape, and clicks the canvas
- **THEN** no palette button is pressed and no shape is created

#### Scenario: Pressing the armed tile disarms the tool
- **WHEN** the user presses the Governance Crew tile and then presses it again
- **THEN** no palette button is pressed, the tool is disarmed, no shape is created, and the history holds no new step

#### Scenario: A disarmed tile creates nothing
- **WHEN** the user presses the Text tile twice and then clicks the empty canvas
- **THEN** no shape is created and nothing is selected

#### Scenario: Creating one shape is one undo step
- **WHEN** the user creates a shape
- **THEN** the history holds exactly one more undo step, and arming the tool alone added none

#### Scenario: A created shape lands its top-left corner on the grid
- **WHEN** the magnet is on and the user arms the Crew bar tool and clicks a point of the canvas
- **THEN** the new shape has the default size of its kind and its top-left corner is at a multiple of 20 on both axes

#### Scenario: Redo gives back the place of a created Base
- **WHEN** the user creates a Base over another Base, presses undo, then redo
- **THEN** the Base is back with the same id and at the exact place the placement rule found, and the history holds one step for the creation

#### Scenario: A drag with the tool of a free shape draws it
- **WHEN** the user arms the rectangle tool, presses on the canvas, moves the pointer 120 pixels to the right and 80 down and releases
- **THEN** one rectangle of 120 by 80 is created with its top left corner at the press, it is the only selected shape, no tile is pressed, and the history holds one more step

### Requirement: Created shapes take their place in the paint order

The system SHALL insert a created shape in the paint order according to the layer rank of its kind (L in `unfix/02-lire-le-schema.md`): in front of every shape whose rank is the same or lower, and behind every shape whose rank is higher. Shapes of equal rank keep the order of creation, so the newest is in front. The free kinds (the Post-it, the free text, the image, the card and the legend) share one rank above every unFIX rank (see `unfix-shapes` and `stacking-order`), so that a created free element goes on top of the free stack, whatever its kind and whatever the user did to the order before, and a created unFIX element goes below every free element. The commands of `stacking-order` SHALL be the only way the user changes the order of the free elements afterwards.

#### Scenario: A Turf goes behind existing bars
- **WHEN** a document holds a Crew bar and the user creates a Turf
- **THEN** the Turf is before the Crew bar in the paint order and is drawn behind it

#### Scenario: A Crew bar goes in front of an existing Turf
- **WHEN** a document holds a Turf and the user creates a Crew bar
- **THEN** the Crew bar is after the Turf in the paint order

#### Scenario: Shapes of the same kind stack in creation order
- **WHEN** the user creates two Crew bars one after the other
- **THEN** the second is after the first in the paint order

#### Scenario: A star goes in front of existing Crews
- **WHEN** a document holds a Value Stream Crew and a Capability Crew and the user creates a star
- **THEN** the star is after both Crews in the paint order

#### Scenario: A Crew created later stays behind a star
- **WHEN** a document holds a star and the user creates a Capability Crew
- **THEN** the Capability Crew is before the star in the paint order

#### Scenario: A created Post-it goes on top of the free stack
- **WHEN** a document holds a free text, an image and a legend, and the user creates a Post-it
- **THEN** the Post-it is the last shape of the paint order, after the free text, the image and the legend

#### Scenario: A Crew created later goes below every free element
- **WHEN** a document holds a Post-it and a free text, and the user creates a Value Stream Crew
- **THEN** the Crew is before the Post-it and the free text in the paint order

### Requirement: Membership of a created shape

The system SHALL give a created shape the parent its place calls for when its kind can be contained (see `shape-definitions`): the **topmost container drawn below it** — a Base, a Turf, a Crew or a Forum that comes earlier in the paint order, so with a lower layer rank or an earlier place at the same rank — whose outline contains the **center** of the shape, never the shape itself nor one of its own descendants. When several containers below it contain the center, the one drawn last wins. A shape that can be contained SHALL then move with its parent as `board-interaction` states, and a container SHALL itself be contained by a lower container, so that a Crew, a Turf or a Forum may belong to a Turf or a Base. A kind that cannot be contained — the Post-it — SHALL never have a parent. A star is a contained kind that contains nothing: it takes the parent its centre calls for, like an avatar, and the shapes created over it belong to the container below it (see `investment-stars`). A shape whose parent is recomputed later follows this same rule (see "The parent of a shape is recomputed when a move ends").

#### Scenario: A Crew bar created inside a Base becomes its member
- **WHEN** the user arms the Crew bar tool and clicks inside the ellipse of a Base, away from its outline
- **THEN** the new Crew bar has that Base as its parent

#### Scenario: A Crew bar created outside every Base has no parent
- **WHEN** the user arms the Crew bar tool and clicks the canvas outside every Base
- **THEN** the new Crew bar has no parent

#### Scenario: A Turf created inside a Base is not a member
- **WHEN** the user creates a Base that holds a Forum, arms the Turf tool and clicks inside the ellipse of the Base, on the Forum
- **THEN** the Turf is not a member of the Base: its parent is the Forum it was drawn on, which is drawn below it

#### Scenario: A Turf created inside a Base with nothing drawn below it is contained by it
- **WHEN** the user arms the Turf tool and clicks inside the ellipse of a Base that holds no Forum
- **THEN** the new Turf has that Base as its parent, and dragging the Base moves the Turf

#### Scenario: The new member follows its Base
- **WHEN** the user creates a Crew bar inside a Base and then drags that Base
- **THEN** the new Crew bar moves by the same offset as the Base

#### Scenario: An avatar created on a Crew takes it for parent
- **WHEN** the user creates a Base, a Crew bar inside it, and an avatar whose center lies on the Crew bar
- **THEN** the avatar has the Crew bar as its parent, and dragging the Crew bar moves the avatar

#### Scenario: The topmost container under the center is the parent
- **WHEN** two Crew bars overlap, one drawn over the other, and the user creates an avatar whose center lies on both
- **THEN** the avatar has the Crew bar drawn last as its parent, and dragging the other Crew bar does not move the avatar

#### Scenario: A Post-it created on a container has no parent
- **WHEN** the user creates a Crew bar inside a Base and then a Post-it with its center on the Crew bar
- **THEN** the Post-it has no parent, and dragging the Crew bar does not move the Post-it

#### Scenario: A Forum created on a Turf is not contained by the Turf
- **WHEN** the user creates a Turf outside every Base and then a Forum with its center on the Turf
- **THEN** the Forum has no parent

#### Scenario: A Base created on another Base is contained by it
- **WHEN** the user turns the Base non-overlap switch off, creates a Base, then creates a second Base whose center lies on the first
- **THEN** the second Base has the first as its parent, and dragging the first moves the second

#### Scenario: A star created on a Crew takes it for parent
- **WHEN** the user creates a Base, a Crew bar inside it, and a star whose centre lies on the Crew bar
- **THEN** the star has the Crew bar as its parent, and dragging the Crew bar moves the star

#### Scenario: A shape created over a star belongs to the container below
- **WHEN** a star lies on a Crew bar and the user creates an avatar whose centre lies on the star
- **THEN** the avatar has the Crew bar as its parent, and not the star

### Requirement: The parent of a shape is recomputed when a move ends

The system SHALL recompute the parent of every moved shape whose own parent did not move with it, by the rule of "Membership of a created shape", when a gesture that moves shapes ends. A moved shape whose parent moved with it SHALL keep that parent, so that a container moving with its descendants reparents none of them. A Crew or a Forum that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place" in `board-interaction`) SHALL have its parent recomputed by the same rule at the same moment, without moving: its parent was the shape that moved away, so it becomes the topmost container drawn below it that holds its center, which can be the moved shape again when it still lies there, or none; what it contains SHALL keep it as parent. Any other shape that is not moved SHALL keep its parent, and a resize SHALL NOT recompute a parent (see `shape-resize`). The new parent SHALL belong to the undo step of the move, so that undo gives the former parent back, for the moved shapes and for the shapes left in place, and redo gives the new one (see `undo-redo`).

#### Scenario: A shape dropped on another container changes its parent
- **WHEN** a Base holds a Turf and a Crew bar inside the Turf, and the user drags the Crew bar out of the Turf onto the Base, away from the Turf
- **THEN** the Crew bar has the Base as its parent

#### Scenario: A shape dropped outside every container has no parent
- **WHEN** a Base holds a Crew bar and the user drags the Crew bar outside the Base
- **THEN** the Crew bar has no parent

#### Scenario: A Post-it dropped on a container keeps no parent
- **WHEN** the user drags a Post-it onto a Crew bar
- **THEN** the Post-it has no parent and the Crew bar does not carry it

#### Scenario: Moving a container keeps the parent of its descendants
- **WHEN** a Crew bar holds an avatar and the user drags the Crew bar onto another container
- **THEN** the avatar keeps the Crew bar as its parent

#### Scenario: A shape moved with its parent keeps its parent
- **WHEN** a Turf holds a Crew bar, both are selected, and the user drags them
- **THEN** the Crew bar keeps the Turf as its parent

#### Scenario: The new parent is undone with the move
- **WHEN** the user drags a Crew bar from its Base onto another Base and presses undo once, then redo once
- **THEN** the undo gives the first Base back as the parent, and the redo gives the second Base back

#### Scenario: A Crew left in place takes the container below it
- **WHEN** a Base holds a Crew bar that holds a smaller Crew bar, and the user drags the outer Crew bar so that the inner Crew bar stays inside the Base, away from the outer one
- **THEN** the inner Crew bar has not moved and has the Base as its parent

#### Scenario: A Crew left in place with nothing below it has no parent
- **WHEN** a Crew bar outside every Base holds a smaller Crew bar, and the user drags the outer Crew bar away from it
- **THEN** the inner Crew bar has not moved and has no parent

#### Scenario: A Crew left in place keeps the moved Crew when it still covers it
- **WHEN** a Crew bar holds a smaller Crew bar and the user drags the outer Crew bar by 10 pixels, so that the outer one still covers the center of the inner one
- **THEN** the inner Crew bar has not moved and still has the outer Crew bar as its parent

#### Scenario: An avatar of a Crew left in place keeps its parent
- **WHEN** a Crew bar holds an inner Crew bar that holds an avatar, and the user drags the outer Crew bar away
- **THEN** the avatar has not moved and still has the inner Crew bar as its parent

#### Scenario: A Forum left in place takes the container below it
- **WHEN** a Base holds a Forum that holds an inner Forum, and the user drags the outer Forum so that the inner Forum stays in the Base, away from the outer one
- **THEN** the inner Forum has the Base as its parent

#### Scenario: The detached parent is undone with the move
- **WHEN** the user drags a Crew bar away from the inner Crew bar it holds, then presses undo once and redo once
- **THEN** the undo gives the inner Crew bar its former parent, the Crew bar, and the redo gives the new parent back

#### Scenario: A star dropped on a Crew bar changes its parent
- **WHEN** a Base holds a Crew bar and a star on the Base away from the Crew bar, and the user drags the star onto the Crew bar
- **THEN** the star has the Crew bar as its parent, and dragging the Crew bar moves the star

#### Scenario: A star dragged off a Crew bar leaves it
- **WHEN** a Crew bar holds a star and the user drags the star outside every container
- **THEN** the star has no parent, and dragging the Crew bar no longer moves it

### Requirement: Deleting shapes

The system SHALL delete the selected shapes when the user presses Delete or Backspace, with no confirmation. Deleting a container SHALL also delete every shape it contains, at every depth. Deleting a shape that has a parent SHALL leave that parent and the other shapes of that parent in place, and SHALL delete the shapes it contains with it. After a deletion the selection SHALL be empty. A deletion SHALL be one undo step, whatever the number of shapes removed. Pressing Delete or Backspace with an empty selection, or during a drag, SHALL do nothing and SHALL NOT add an undo step. The drawing SHALL stop showing a deleted shape.

#### Scenario: Delete removes the selected shape
- **WHEN** the user selects a Crew bar and presses Delete
- **THEN** the shape is gone from the document and from the drawing, and nothing is selected

#### Scenario: Backspace removes the selected shape
- **WHEN** the user selects a Crew bar and presses Backspace
- **THEN** the shape is gone from the document and from the drawing

#### Scenario: Deleting a Base deletes its members
- **WHEN** the user selects a Base that has two members and presses Delete
- **THEN** the Base and both members are gone, and the history holds exactly one more undo step

#### Scenario: Deleting a Crew deletes the avatars it contains
- **WHEN** a Base holds a Crew bar, the Crew bar holds two avatars, and the user selects the Crew bar and presses Delete
- **THEN** the Crew bar and both avatars are gone, the Base remains, and the history holds exactly one more undo step

#### Scenario: Deleting a Turf deletes its Crews and their avatars
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar and the Crew bar holds an avatar, and the user selects the Turf and presses Delete
- **THEN** the Turf, the Crew bar and the avatar are gone, the Base remains, and the history holds exactly one more undo step

#### Scenario: Deleting a member leaves its Base
- **WHEN** the user selects one member of a Base that has two members and presses Delete
- **THEN** only that member is gone; the Base and the other member remain

#### Scenario: Deleting a selection is one step
- **WHEN** the user selects two Crew bars with Shift-click and presses Delete
- **THEN** both are gone and the history holds exactly one more undo step

#### Scenario: Delete with nothing selected does nothing
- **WHEN** nothing is selected and the user presses Delete
- **THEN** the document is unchanged and the history holds no new step

#### Scenario: Delete during a drag does nothing
- **WHEN** the user drags a Base and presses Delete before releasing
- **THEN** no shape is deleted and the drag continues

### Requirement: Shape ids are issued by the document

The system SHALL give every created shape an id that no shape of the document has, issued from a counter stored in the document. An id SHALL NOT be reused for another shape later in the same document, not even after the shape that held it was deleted or its creation was undone. The same document and the same sequence of inputs SHALL always give the same ids. An id SHALL never collide with the id of a shape that came from a loaded document, whatever the format of that id.

#### Scenario: A created shape has a fresh id
- **WHEN** the user creates a shape in a document that already holds shapes
- **THEN** the id of the new shape differs from the id of every other shape

#### Scenario: A deleted id is not reused
- **WHEN** the user creates a shape, deletes it, and creates another shape of the same kind
- **THEN** the second shape has a different id from the first

#### Scenario: Redo gives back the same id
- **WHEN** the user creates a shape, undoes the creation, and redoes it
- **THEN** the shape is back with the id it had after the first creation

#### Scenario: A loaded id never collides
- **WHEN** a document that holds a Base with id `base-1` and a counter at zero is loaded and the user creates a Base
- **THEN** the new Base has an id other than `base-1`

#### Scenario: Ids are repeatable
- **WHEN** the same sequence of creations and deletions is played on a fresh page from the same starting document
- **THEN** the shapes of the two documents have the same ids in the same order

### Requirement: The membership of a marker

The system SHALL apply the rule of "Membership of a created shape" and of "The parent of a shape is recomputed when a move ends" to a Base drawn as a marker (see `base-marker`) with the role that the mode gives it: a marker is contained, so it SHALL take the topmost container drawn below it whose outline holds its centre — a Base, a Turf, a Crew or a Forum — and it SHALL follow that container when the container moves. A marker SHALL NOT be a container, so a shape whose centre lies on a marker SHALL take the container below it as its parent. A Base SHALL take the parent its mode gives it when it becomes a marker, and its place in the paint order SHALL be the one of the marker then, in the same undo step as the size change (see `undo-redo`). A Base grown back SHALL be a container again, shall take the parent of a Base, and SHALL contain the shapes drawn on it, without taking back the shapes it had before it became a marker.

#### Scenario: A Base shrunk into a marker takes the container under it as parent
- **WHEN** an empty Base lies inside a Turf and the user shrinks it under the threshold, then drags the Turf
- **THEN** the marker has the Turf as its parent and moves with it

#### Scenario: A marker dropped on a Base follows it
- **WHEN** the user drags a marker whose centre lies on another Base and then drags that Base
- **THEN** the marker has that Base as its parent and moves with it

#### Scenario: A marker dropped on a Turf follows it
- **WHEN** the user drags a marker whose centre lies on a Turf and then drags the Turf
- **THEN** the marker has the Turf as its parent and moves with it

#### Scenario: A marker dropped on a Crew follows it
- **WHEN** the user drags a marker whose centre lies on a Governance Crew and then drags the Crew
- **THEN** the marker has the Crew as its parent and moves with it

#### Scenario: A marker dropped on a Forum follows it
- **WHEN** the user drags a marker whose centre lies on a Forum and then drags the Forum
- **THEN** the marker has the Forum as its parent and moves with it

#### Scenario: A shape created on a marker belongs to the container below
- **WHEN** a marker lies inside a Base and the user creates a Crew bar whose centre lies on the marker
- **THEN** the Crew bar has the Base as its parent and not the marker

#### Scenario: A Base grown back contains again
- **WHEN** a marker inside a Turf is grown back into a Base and the user creates a Crew bar whose centre lies on it
- **THEN** the Crew bar has the Base as its parent

### Requirement: A lifecycle badge takes its place and its parent like an avatar

The system SHALL create a lifecycle badge in the paint order after the shapes of its rank or a lower one and before the shapes of a higher one, and SHALL give it the parent that its place calls for, by the rules of "Created shapes take their place in the paint order", "Membership of a created shape" and "The parent of a shape is recomputed when a move ends" above, since its definition says that it is contained and contains nothing (see `lifecycle-badges` and `shape-definitions`). The parent of a badge SHALL be the topmost container drawn below it whose outline contains its center, or none; a badge SHALL NOT be the parent of any shape, so that a shape created over a badge belongs to the container below it.

#### Scenario: A lifecycle badge goes in front of existing Crews
- **WHEN** a document holds a Value Stream Crew and a Capability Crew and the user creates a lifecycle badge
- **THEN** the badge is after both Crews in the paint order

#### Scenario: A Crew created later stays behind a lifecycle badge
- **WHEN** a document holds a lifecycle badge and the user creates a Capability Crew
- **THEN** the Capability Crew is before the badge in the paint order

#### Scenario: A lifecycle badge created on a Turf takes it for parent
- **WHEN** the user creates a Base, a Turf inside it, and a lifecycle badge whose center lies on the Turf
- **THEN** the badge has the Turf as its parent, and dragging the Turf moves the badge

#### Scenario: A shape created over a lifecycle badge belongs to the container below
- **WHEN** a lifecycle badge lies on a Crew bar and the user creates an avatar whose center lies on the badge
- **THEN** the avatar has the Crew bar as its parent, and not the badge

#### Scenario: A lifecycle badge dropped on a Turf changes its parent
- **WHEN** a Base holds a Turf and a lifecycle badge on the Base away from the Turf, and the user drags the badge onto the Turf
- **THEN** the badge has the Turf as its parent, and dragging the Turf moves the badge

#### Scenario: A lifecycle badge dragged off a Turf leaves it
- **WHEN** a Turf holds a lifecycle badge and the user drags the badge outside every container
- **THEN** the badge has no parent, and dragging the Turf no longer moves it

### Requirement: A team stamp takes its place and its parent like an avatar

The system SHALL create a team stamp in the paint order after the shapes of its rank or a lower one and before the shapes of a higher one, and SHALL give it the parent that its place calls for, by the rules of "Created shapes take their place in the paint order", "Membership of a created shape" and "The parent of a shape is recomputed when a move ends" above, since its definition says that it is contained and contains nothing (see `teaming-options` and `shape-definitions`). The parent of a stamp SHALL be the topmost container drawn below it whose outline contains its center, or none; a stamp SHALL NOT be the parent of any shape, so that a shape created over a stamp belongs to the container below it.

#### Scenario: A team stamp goes in front of existing Crews
- **WHEN** a document holds a Value Stream Crew and a Capability Crew and the user creates a team stamp
- **THEN** the stamp is after both Crews in the paint order

#### Scenario: A Crew created later stays behind a team stamp
- **WHEN** a document holds a team stamp and the user creates a Capability Crew
- **THEN** the Capability Crew is before the stamp in the paint order

#### Scenario: A team stamp created on a Crew takes it for parent
- **WHEN** the user creates a Base, a Crew bar inside it, and a team stamp whose centre lies on the Crew bar
- **THEN** the stamp has the Crew bar as its parent, and dragging the Crew bar moves the stamp

#### Scenario: A shape created over a team stamp belongs to the container below
- **WHEN** a team stamp lies on a Crew bar and the user creates an avatar whose centre lies on the stamp
- **THEN** the avatar has the Crew bar as its parent, and not the stamp

#### Scenario: A team stamp dropped on a Crew bar changes its parent
- **WHEN** a Base holds a Crew bar and a team stamp on the Base away from the Crew bar, and the user drags the stamp onto the Crew bar
- **THEN** the stamp has the Crew bar as its parent, and dragging the Crew bar moves the stamp

#### Scenario: A team stamp dragged off a Crew bar leaves it
- **WHEN** a Crew bar holds a team stamp and the user drags the stamp outside every container
- **THEN** the stamp has no parent, and dragging the Crew bar no longer moves it

### Requirement: An imported image takes its place and its parent like an avatar

The system SHALL add an imported image in the paint order after the shapes of its rank or a lower one and before the shapes of a higher one, so that it is in front of the Crews, the Forums, the Turfs, the Bases and the avatars and on top of the free stack, in front of the Post-its, the free texts, the cards, the legend and the other images that the document already holds (see `stacking-order`), and SHALL give it the parent that its place calls for, by the rules of "Created shapes take their place in the paint order", "Membership of a created shape" and "The parent of a shape is recomputed when a move ends" above, since its definition says that it is contained and contains nothing (see `image-import` and `shape-definitions`). The parent of an image SHALL be the topmost container drawn below it whose outline contains its center, or none; an image SHALL NOT be the parent of any shape, so that a shape created over an image belongs to the container below it. When several images are imported at once, each SHALL take its own place and its own parent from its own center, and the images SHALL be in the order of the files in the paint order.

#### Scenario: An image goes in front of existing Crews and avatars
- **WHEN** a document holds a Value Stream Crew and an avatar, and the user imports an image
- **THEN** the image is after both in the paint order

#### Scenario: An image goes in front of an existing Post-it
- **WHEN** a document holds a Post-it and a free text, and the user imports an image
- **THEN** the image is after the Post-it and the free text in the paint order, and a click on the part where it overlaps the Post-it selects the image

#### Scenario: An image goes behind a Post-it
- **WHEN** a document holds a Post-it and the user imports an image over it, then presses `[` with the image selected
- **THEN** the image is before the Post-it in the paint order, and still after every unFIX shape

#### Scenario: A Crew created later stays behind an image
- **WHEN** a document holds an image and the user creates a Capability Crew
- **THEN** the Capability Crew is before the image in the paint order

#### Scenario: An image placed on a Crew bar takes it for parent
- **WHEN** the user creates a Base and a Crew bar inside it, and imports an image whose center lies on the Crew bar
- **THEN** the image has the Crew bar as its parent, and dragging the Crew bar moves the image

#### Scenario: A shape created over an image belongs to the container below
- **WHEN** an image lies on a Crew bar and the user creates an avatar whose center lies on the image
- **THEN** the avatar has the Crew bar as its parent, and not the image

#### Scenario: An image dropped on a Crew bar changes its parent
- **WHEN** a Base holds a Crew bar and an image on the Base away from the Crew bar, and the user drags the image onto the Crew bar
- **THEN** the image has the Crew bar as its parent, and dragging the Crew bar moves the image

#### Scenario: Several images take their own parent
- **WHEN** a Turf covers the center of the view and ends 10 document units to the right of it, and the user imports two images in one import
- **THEN** the first image has the Turf as its parent, and the second image, whose center is 24 units to the right of the first, has no parent

#### Scenario: Deleting the Turf deletes its image
- **WHEN** an image belongs to a Turf and the user deletes the Turf
- **THEN** the image is deleted with it, and one undo brings both back

### Requirement: Shapes are created, contained and deleted on the current page

The system SHALL create a shape on the current page, SHALL decide its parent only among the shapes of that page (see "Membership of a created shape" and "The parent of a shape is recomputed when a move ends"), and SHALL delete a shape from the page that holds it, with its members and groups of that page. A shape SHALL NOT take a parent on another page, a rule that moves a shape or its members SHALL NOT read the shapes of another page, and the paint order of a page SHALL be independent of that of another page: a new shape takes its place in the paint order of the page it is created on.

#### Scenario: A shape created on a page is on that page
- **WHEN** the user creates a Base on the second page
- **THEN** the second page holds the Base and the first page does not

#### Scenario: A shape created over a Base of another page has no parent
- **WHEN** the first page holds a Base, and the user creates a Crew bar on the second page with its center at the place of that Base
- **THEN** the Crew bar has no parent

#### Scenario: Deleting a Base deletes the members of its page only
- **WHEN** the first page holds a Base with a Crew bar inside it, the second page holds a Crew bar at the same place, and the user deletes the Base on the first page
- **THEN** the first page holds nothing and the Crew bar of the second page is still there

#### Scenario: A new shape is on top of its page
- **WHEN** the second page holds two shapes and the user creates a Post-it on it
- **THEN** the Post-it is the last shape of the second page in the paint order

### Requirement: Shape ids are unique across the pages

The system SHALL give every created shape an id that no shape of any page of the document has, from the one counter of the document (see "Shape ids are issued by the document" and "Ids are unique across the pages" in `pages`). Ids SHALL be unique across the pages even for a shape pasted from another page, a shape created by a duplicate of a page, and a shape that an undo or a redo brings back. An id SHALL never collide with the id of a shape that came from a loaded document, on any of its pages.

#### Scenario: A shape created on another page has a fresh id
- **WHEN** the first page holds a shape with the id `base-3` and a counter at 3, and the user creates a Base on the second page
- **THEN** the new Base has an id other than `base-3`

#### Scenario: A loaded id on another page never collides
- **WHEN** a document whose second page holds a Base with the id `crew-1` and whose counter is at 1 is loaded, and the user creates a Crew on the first page
- **THEN** the new Crew has an id other than `crew-1`

#### Scenario: A deleted page frees no id
- **WHEN** the user creates a Base on the second page, deletes that page, and creates a Base on the first page
- **THEN** the second Base has a different id from the first

### Requirement: Deleting an element deletes the connectors attached to it

The system SHALL delete, with every shape that a deletion removes, every connector (see `connectors`) that has an end attached to one of those shapes, in the same undo step, whatever removes the shape: the Delete or Backspace key on the selection, the deletion of a container with the shapes it contains at every depth, or a cut (see `clipboard`). A connector whose ends are attached to two removed shapes SHALL be deleted once. A connector with a free end that lies over a removed shape, and a connector attached to shapes that stay, SHALL stay. One undo SHALL give back the shapes and their connectors together, attached as they were, and one redo SHALL delete them again. A connector selected alone SHALL be deleted alone by the Delete or Backspace key, as one undo step, and the shapes it is attached to SHALL stay where they are and unchanged. The selection after the deletion SHALL be empty, as after any deletion.

#### Scenario: Deleting an element deletes its connectors in one step
- **WHEN** rectangles A, B and C are joined by a connector from A to B and a connector from B to C, and the user selects B and presses Delete
- **THEN** B and both connectors are gone, A and C remain, and the history holds exactly one more undo step

#### Scenario: Undo gives back the element and its connectors
- **WHEN** the user then presses undo once and redo once
- **THEN** the undo gives back B and both connectors, attached to A, B and C as before with the same routes, and the redo deletes B and both connectors again

#### Scenario: Deleting a container deletes the connectors of its members
- **WHEN** a Base holds two Crew bars joined by a connector, a Post-it outside the Base is joined to one of the bars by a second connector, and the user deletes the Base
- **THEN** the Base, the two bars and both connectors are gone, the Post-it remains, and the history holds exactly one more undo step

#### Scenario: A connector is deleted alone
- **WHEN** two rectangles are joined by a connector and the user clicks the line and presses Backspace
- **THEN** the connector is gone, both rectangles remain unchanged, and one undo gives the connector back attached to both

#### Scenario: A connector deleted with both its elements is deleted once
- **WHEN** two rectangles joined by a connector are selected together with the connector and the user presses Delete, then undo once
- **THEN** the deletion removes the three shapes in one step, and the undo gives back the two rectangles and one connector attached to them

#### Scenario: A free end over a deleted element keeps its connector
- **WHEN** a connector goes from a rectangle A to a free end that lies inside a Post-it, and the user deletes the Post-it
- **THEN** the connector remains, still attached to A, with its free end where it was
