## ADDED Requirements

### Requirement: A lent slide page holds only what the slide shows

When the server lends a follower the page of the presented slide (requirement "The slides of a presentation do not share their pages"), it SHALL send that page masked to the presented frame, computed from the stored document with boxes only: the page with an empty name, and only the shapes whose box reaches the frame's box, the box of a turned shape of a kind that rotates being the box of its turned corners. A shape whose box crosses the frame's edge SHALL be sent whole, as stored; a shape whose box lies entirely outside the frame's box, touching its edge at most, SHALL NOT be sent. A connector SHALL be judged by its own box like any shape; an end of a sent connector attached to a shape that is not sent SHALL reach the follower as a free end at its stored point. A group SHALL be sent only when one of its members, or of its nested groups, is sent. The order of the sent shapes SHALL be their order on the page, and an index sent to the follower SHALL count the sent shapes only. The document the follower receives SHALL name no asset of an image that is not sent. While the follower is lent the page, the server SHALL send it, in place of the operations of a numbered patch on that page, the operations that turn the masked page it last received into the masked page after the patch (the patch keeps its number); a rename of the page, and any change of a shape that stays outside the slide, SHALL reach no follower; a creation of the lent page (an undo of its deletion, a restored version) SHALL reach the follower masked the same way, and a change of the sequence SHALL name to the follower no frame it was not sent. A change of slide to another frame of the same page SHALL send the follower a new welcome of the page masked to the new frame. The list of participants a follower receives SHALL name, among the holds on the lent page, only the shapes it was sent. A participant who shares the page, an owner, and every participant outside a presentation SHALL receive the page whole, as before.

#### Scenario: A follower receives nothing of the slide page outside the slide
- **GIVEN** a board of the pages "Today" and "Secret plan", whose sequence is the frame "A" on "Today" and the frame "B" on "Secret plan", "B" holding a Post-it "Inside note" and a Post-it "Outside note" placed beside "B", a guest link sharing "Today" only, Ada (owner) presenting "A" and Bob (guest) following
- **WHEN** Ada presses Right
- **THEN** Bob's page shows the slide "B" with the Post-it "Inside note", and no message Bob's page received holds the text "Secret plan" or "Outside note"

#### Scenario: The server sends the lent page without its name
- **GIVEN** board "a" of pages "p1" and "p2", "p2" named "Secret plan" and holding the frame "f2", a guest link sharing "p1", the owner and a guest connected
- **WHEN** the owner sends `present` "f2"
- **THEN** the guest receives a welcome holding the page "p2" with an empty name, and no message the guest receives holds "Secret plan"

#### Scenario: The server sends only the shapes that reach the frame
- **GIVEN** board "a" whose page "p2" holds the frame "f2" at (0, 0) of 320 by 180, a Post-it "in" inside it, a Post-it "across" across its right edge, a Post-it "out" at (1000, 1000), a Post-it "edge" whose left side lies on the frame's right edge, and a turned Post-it "turned" whose box before turning lies outside the frame and whose turned box reaches into it; a guest link sharing "p1", the owner and a guest connected
- **WHEN** the owner sends `present` "f2"
- **THEN** the page "p2" of the guest's welcome holds "f2", "in", "across" and "turned", "across" with the position and size stored, and does not hold "out" nor "edge"; no message the guest receives holds the id "out" or "edge"

#### Scenario: A connector to a hidden shape reaches the follower with a free end
- **GIVEN** the page "p2" of board "a" holds the frame "f2", the Post-it "in" inside it, the Post-it "out" outside it, a connector "c1" from "in" to "out" whose box reaches the frame, and a connector "c2" between two shapes outside the frame whose box lies outside it; a guest link sharing "p1", the owner and a guest connected
- **WHEN** the owner sends `present` "f2"
- **THEN** the page "p2" of the guest's welcome holds "c1", its start attached to "in" and its end a free end at its stored point, holds neither "c2" nor "out", and no message the guest receives holds the id "out"

#### Scenario: A group is sent only with a sent member
- **GIVEN** the page "p2" of board "a" holds the frame "f2", a group "g1" of the Post-its "in" (inside the frame) and "out" (outside), and a group "g2" of two Post-its outside the frame; a guest link sharing "p1", the owner and a guest connected
- **WHEN** the owner sends `present` "f2"
- **THEN** the page "p2" of the guest's welcome holds the group "g1" and the Post-it "in", and holds neither the group "g2" nor its Post-its nor "out"

#### Scenario: The image of a hidden shape is never named to the follower
- **GIVEN** the page "p2" of board "a" holds the frame "f2", an image inside it of the asset "a-in" and an image outside it of the asset "a-out"; a guest link sharing "p1", the owner and a guest connected
- **WHEN** the owner sends `present` "f2"
- **THEN** the assets of the guest's welcome name "a-in" and not "a-out", and no message the guest receives holds "a-out"

#### Scenario: The edit of a hidden shape reaches no follower
- **GIVEN** the owner presents "f2" on "p2" of board "a", whose Post-it "out" lies outside "f2", and a guest connected who sees "p2" for the presentation only
- **WHEN** the owner sends a patch that moves "out" to another place outside "f2", writes the text "Hidden" in it, and renames "p2" "Secret plan"
- **THEN** the guest receives the patch under the same number as the owner, and no operation of it names "out" nor holds "Hidden" or "Secret plan"

#### Scenario: A shape moved into the slide reaches the follower
- **GIVEN** the owner presents "f2" on "p2" of board "a", whose Post-it "out" lies outside "f2", and a guest connected who sees "p2" for the presentation only
- **WHEN** the owner sends a patch that moves "out" inside "f2"
- **THEN** the guest receives the patch under the same number with a `put` of "out" at its new place

#### Scenario: A shape moved out of the slide leaves the follower's board
- **GIVEN** the owner presents "f2" on "p2" of board "a", whose Post-it "in" lies inside "f2", and a guest connected who sees "p2" for the presentation only
- **WHEN** the owner sends a patch that moves "in" to (1000, 1000)
- **THEN** the guest receives the patch under the same number with a `delete` of "in" and no `put` of it, and no message the guest receives holds its new place

#### Scenario: Moving the presented frame cuts the page again
- **GIVEN** the owner presents "f2" on "p2" of board "a", whose Post-it "in" lies inside "f2" and "out" at (1000, 1000), and a guest connected who sees "p2" for the presentation only
- **WHEN** the owner sends a patch that moves "f2" so that it covers "out" and no longer "in"
- **THEN** the guest receives the patch under the same number with a `put` of "f2", a `put` of "out" and a `delete` of "in"

#### Scenario: The next slide on the same page cuts the page again
- **GIVEN** board "a" whose page "p2" holds the frames "f2" and "f3" of the sequence, far apart, the Post-it "n2" inside "f2" and "n3" inside "f3"; a guest link sharing "p1", the owner presenting "f2" and a guest connected
- **WHEN** the owner sends `present` "f3"
- **THEN** the guest receives a welcome whose page "p2" holds "f3" and "n3" and neither "f2" nor "n2", then the message `slide` "f3"

#### Scenario: The list of participants names no hidden shape to a follower
- **GIVEN** the owner presents "f2" on "p2" of board "a", whose Post-it "in" lies inside "f2" and "out" outside it, and a guest connected who sees "p2" for the presentation only
- **WHEN** the owner sends `select` of "in" and "out" on "p2"
- **THEN** the list of participants the guest receives shows the owner holding "in" only, and the list the owner receives shows it holding "in" and "out"

#### Scenario: A participant who shares the slide page receives it whole
- **GIVEN** board "a" whose page "p2", named "Secret plan", holds the frame "f2" and the Post-it "out" outside it; a guest link sharing "p1" and "p2", the owner and a guest connected
- **WHEN** the owner sends `present` "f2"
- **THEN** the guest's page "p2" keeps the name "Secret plan" and the Post-it "out", and a patch of the owner that moves "out" reaches the guest whole

#### Scenario: A follower who joins during the presentation receives the masked page
- **GIVEN** the owner presents "f2" on "p2" of board "a", named "Secret plan", whose Post-it "out" lies outside "f2", and a guest link sharing "p1"
- **WHEN** a guest opens the guest link
- **THEN** its welcome holds the page "p2" with an empty name, "f2" and not "out"

#### Scenario: Undoing the deletion of the lent page sends it masked
- **GIVEN** the owner presents "f2" on "p2" of board "a", named "Secret plan", whose Post-it "out" lies outside "f2", and a guest connected who sees "p2" for the presentation only
- **WHEN** the owner sends a patch that deletes the page "p2", then a patch that creates it again whole, as an undo does
- **THEN** the guest receives the second patch under the same number with the creation of "p2" with an empty name, holding "f2" and not "out", and no message the guest receives holds "Secret plan" or the id "out"

#### Scenario: A change of the sequence names no hidden frame to a follower
- **GIVEN** the owner presents "f2" on "p2" of board "a", whose frame "f3" lies outside "f2", and a guest connected who sees "p2" for the presentation only
- **WHEN** the owner sends a patch that makes the sequence "f2", "f3", "f1"
- **THEN** the guest receives the patch under the same number with the sequence "f2", "f1", and no message the guest receives holds the id "f3"
