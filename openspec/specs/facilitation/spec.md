# facilitation Specification

## Purpose

The workshop flow of an online board: an owner present leads, every participant follows its page and its presentation, and the pages the facilitator leads to become shared with the guests and readers who were there.

## Requirements

### Requirement: An owner leads the workshop

The Display group of the top bar of an online board joined as an owner SHALL show a toggle "Lead the workshop" (`aria-pressed`): an icon button like the other buttons of the group, its pictogram from `assets/pictos/` and distinct from the crown of the avatar role button, its name and tooltip "Lead the workshop" in the language of the interface, immediately after the Share button and before the settings button (see `icon-toolbar`, "The top bar is split into a File group and a Display group"); on a phone, which has no Display group, the same icon button sits in the bar of the phone before the list of participants (see `touch-input`). Turning it on makes that owner the facilitator of the board; a board has at most one: an owner who turns it on while another leads takes over, and the other's button turns off. Turning it off, or leaving the board, ends the leading. The other participants SHALL see the status "Following <name>" while someone leads. A guest or a reader SHALL see no Lead button.

#### Scenario: An owner turns leading on
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same online board
- **WHEN** Ada presses "Lead the workshop"
- **THEN** Ada's button is pressed, and within one second Bob's top bar shows "Following Ada"

#### Scenario: A guest has no Lead button
- **GIVEN** a signed-in owner and a guest on the same online board
- **WHEN** the guest's page has joined
- **THEN** the guest's top bar shows no "Lead the workshop" button

#### Scenario: A second owner takes the lead over
- **GIVEN** two signed-in owners "Ada" and "Cleo" and a guest "Bob" on the same online board, Ada leading
- **WHEN** Cleo presses "Lead the workshop"
- **THEN** within one second Ada's button is not pressed, Cleo's is, and Bob's top bar shows "Following Cleo"

#### Scenario: The leading ends when the facilitator leaves
- **GIVEN** Ada leads and Bob's top bar shows "Following Ada"
- **WHEN** Ada closes her page
- **THEN** within two seconds Bob's top bar shows no "Following" status

#### Scenario: The server names the facilitator in the list of participants
- **GIVEN** an owner and a guest on board "a"
- **WHEN** the owner sends `lead` on
- **THEN** the list of participants the guest receives marks the owner as the facilitator, and no other entry

#### Scenario: The Lead button shows its pressed state as an icon
- **GIVEN** a signed-in owner and a guest on the same online board
- **WHEN** the owner presses "Lead the workshop", then presses it again
- **THEN** the button shows no visible text throughout, carries `aria-pressed="true"` and a pressed look after the first press, and `aria-pressed="false"` and the look of the other buttons of the Display group after the second, and the guest's top bar shows "Following <name>" and then no "Following" status

### Requirement: Every participant follows the facilitator's page

While an owner leads, each change of its current page, and the start of its leading, SHALL take every other connected participant of the board to that page, whatever page it showed. A participant SHALL keep its own camera of each page. A participant that switches page alone afterwards SHALL stay where it went until the facilitator's next change of page.

#### Scenario: The participants are taken to the facilitator's page
- **GIVEN** Ada leads a board of the pages "Today" and "Target", both shared with the guest link, Ada and Bob on "Today"
- **WHEN** Ada switches to "Target" in the page list
- **THEN** within one second Bob's page control shows "Target"

#### Scenario: Starting to lead takes the participants along
- **GIVEN** a board of the pages "Today" and "Target", both shared with the guest link, Ada on "Target" and Bob on "Today"
- **WHEN** Ada presses "Lead the workshop"
- **THEN** within one second Bob's page control shows "Target"

#### Scenario: Another owner follows too
- **GIVEN** Ada leads, and a second owner "Cleo" shows the page "Today"
- **WHEN** Ada switches to "Target"
- **THEN** within one second Cleo's page control shows "Target"

#### Scenario: A participant who is not led stays on its page
- **GIVEN** Ada and Bob on "Today", nobody leading
- **WHEN** Ada switches to "Target"
- **THEN** one second later Bob's page control still shows "Today"

### Requirement: The facilitator's page becomes shared with the participants present

When the facilitator leads to a page, the server SHALL add that page, durably, to the pages of the guest link if a participant of the guest link is connected and does not see it, and likewise of the reader link; the participants of that link receive the page before they are taken to it. A link with no connected participant SHALL stay as it was. Following SHALL never remove a page from a link.

#### Scenario: A guest is led to a page that was not shared
- **GIVEN** a board of the pages "Today", "Target" and "Detail", a guest link sharing "Today", Ada leading and Bob, a guest of the link, on "Today"
- **WHEN** Ada switches to "Target"
- **THEN** within one second Bob's page control shows "Target" and Bob's page list holds "Today" and "Target" and not "Detail"

#### Scenario: The shared page stays shared after the workshop
- **GIVEN** Bob was led to "Target", which the guest link did not share before
- **WHEN** Ada stops leading, and a guest "Dan" opens the guest link afterwards
- **THEN** Dan's page list holds "Today" and "Target", and Ada's Share dialog shows "Target" ticked for the guest link

#### Scenario: The server adds the page to the links of the connected participants only
- **GIVEN** board "a" of pages "p1" and "p2", a guest link and a reader link both sharing "p1", the owner leading, and a guest of the guest link connected, no reader connected
- **WHEN** the owner sends `goto` "p2"
- **THEN** the stored guest link shares "p1" and "p2", the stored reader link shares "p1" only, and the guest receives a welcome holding "p2" before the message `goto` "p2"

#### Scenario: The reader link gains the page when a reader is connected
- **GIVEN** board "a" of pages "p1" and "p2", a reader link sharing "p1", the owner leading and a reader of the link connected
- **WHEN** the owner sends `goto` "p2"
- **THEN** the stored reader link shares "p1" and "p2", and the reader receives a welcome holding "p2" before the message `goto` "p2"

#### Scenario: Following never unshares a page
- **GIVEN** a guest link sharing "p1" and "p2" of board "a", the owner leading and a guest connected
- **WHEN** the owner sends `goto` "p1" then `goto` "p2"
- **THEN** the stored guest link still shares "p1" and "p2"

### Requirement: A guest moves freely between its shared pages outside a presentation

Outside a presentation, a guest or a reader SHALL switch freely between the pages it shares, the facilitator leading or not, and SHALL never receive the name of a page it does not share.

#### Scenario: A led guest goes back to an earlier page
- **GIVEN** Ada leads and has taken Bob from "Today" to "Target"
- **WHEN** Bob chooses "Today" in his page list
- **THEN** Bob's page control shows "Today" and Ada's still shows "Target"

#### Scenario: A led guest never sees the names of the other pages
- **GIVEN** a board of the pages "Today", "Target" and "Secret plan", a guest link sharing "Today", and Ada leading
- **WHEN** Ada switches to "Target", then to "Today"
- **THEN** no message Bob's page received holds the text "Secret plan"

### Requirement: The presentation of an owner is followed by every participant

When an owner starts the presentation of an online board, every other participant SHALL show the same slide, full screen as `presentation` asks, with the presenter's slide number and the total of the whole sequence, and follow each change of slide. A follower's keys and clicks SHALL NOT change the slide nor end it; leaving full screen keeps it following in the window. A participant who joins meanwhile SHALL show the current slide.

#### Scenario: A guest follows the presenter's slides
- **GIVEN** an online board whose sequence is the frames "A", "B" and "C", all on pages shared with the guest link, Ada (owner) and Bob (guest) joined
- **WHEN** Ada starts the presentation and presses Right
- **THEN** within one second Bob's page shows the presentation with the slide "B" and the number "2 / 3"

#### Scenario: A follower cannot change the slide
- **GIVEN** Ada presents the slide "B" and Bob follows
- **WHEN** Bob presses Right, then Escape
- **THEN** Bob's page still shows the slide "B" in the presentation, and Ada's too

#### Scenario: The presentation ends for everyone
- **GIVEN** Ada presents and Bob follows
- **WHEN** Ada presses Escape
- **THEN** within one second Bob's page shows no presentation and the page it showed before the presentation

#### Scenario: The presentation ends when the presenter leaves
- **GIVEN** Ada presents and Bob follows
- **WHEN** Ada closes her page
- **THEN** within two seconds Bob's page shows no presentation

#### Scenario: A participant who joins during the presentation follows it
- **GIVEN** Ada presents the slide "B"
- **WHEN** a guest "Dan" opens the guest link
- **THEN** within two seconds Dan's page shows the presentation with the slide "B" and the number "2 / 3"

#### Scenario: A second owner cannot start another presentation
- **GIVEN** owners "a1" and "a2" on board "a", "a1" presenting the frame "f1"
- **WHEN** "a2" sends `present` "f2"
- **THEN** no participant receives a slide "f2", and "a1" still presents "f1"

### Requirement: The slides of a presentation do not share their pages

A follower SHALL see the content of a slide on a page it does not share for the time of the presentation only: the page SHALL never be added to a link, the follower SHALL NOT change it (the server refuses its patch with `forbidden`), its page list SHALL NOT show it, it SHALL hold nothing on it, and the page SHALL leave the follower's board when the presentation ends.

#### Scenario: A guest sees a slide of a page it does not share
- **GIVEN** a board whose sequence is "A" on page "Today" and "B" on page "Target", a guest link sharing "Today" only, Ada presenting "A" and Bob following
- **WHEN** Ada goes to "B"
- **THEN** Bob's page shows the slide "B" with the Post-it it holds, and after Ada presses Escape Bob's page list holds "Today" only

#### Scenario: The server lends the slide page for the presentation only
- **GIVEN** board "a" of pages "p1" and "p2", the frame "f2" on "p2", a guest link sharing "p1", the owner and a guest connected
- **WHEN** the owner sends `present` "f2", then `present` null
- **THEN** the guest receives a welcome holding "p2", then the message `slide` "f2" with its number and the number of slides, then the message `slide` null and a welcome without "p2"; the stored guest link shares "p1" only

#### Scenario: A guest cannot write on a lent slide page
- **GIVEN** the owner presents "f2" on "p2" and the guest sees "p2" for the presentation only
- **WHEN** the guest sends a patch that moves a shape of "p2"
- **THEN** the guest receives the error `forbidden` and no participant receives a numbered patch

#### Scenario: A lent slide page grants no hold
- **GIVEN** the owner presents "f2" on "p2" of board "a", a guest link sharing "p1" and a guest connected who sees "p2" for the presentation only
- **WHEN** the guest sends `select` of "f2" on "p2"
- **THEN** the list of participants shows the guest holding nothing, and a patch of the owner that moves "f2" is applied

#### Scenario: The end of a presentation releases a follower's hold on the lent page
- **GIVEN** the owner presents "f2" on "p2" of board "a", a guest link sharing "p1", and a guest connected who holds an element of "p2"
- **WHEN** the owner ends the presentation
- **THEN** the participants receive a list in which the guest holds nothing and is on no page of "p2", and a patch of the owner that moves "f2" is applied

#### Scenario: A goto during a presentation shares nothing
- **GIVEN** the owner leads and presents "f2" on "p2" of board "a", a guest link sharing "p1" and a guest connected
- **WHEN** the owner sends `goto` "p2"
- **THEN** the stored guest link shares "p1" only and the guest receives no message `goto`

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

### Requirement: The server checks every facilitation message

The server SHALL take the sender of `lead`, `goto` and `present` from the connection. It SHALL drop silently, changing nothing, a `lead` or a `present` of a guest or a reader, a `goto` of a participant who does not lead, a `goto` to a page the document does not hold, a `present` of a frame that is not a slide of the document, and a `present` of an owner while another owner presents. Every such message SHALL take a token of the connection's rate (`max_messages_per_second`).

#### Scenario: A guest cannot lead
- **GIVEN** an owner and a guest on board "a"
- **WHEN** the guest sends `lead` on
- **THEN** the list of participants marks no facilitator

#### Scenario: A guest cannot present
- **GIVEN** an owner and a guest on board "a" holding the frame "f1"
- **WHEN** the guest sends `present` "f1"
- **THEN** the owner receives no message `slide`

#### Scenario: A goto of a participant who does not lead is dropped
- **GIVEN** two owners and a guest on board "a" of pages "p1" and "p2", a guest link sharing "p1", nobody leading
- **WHEN** the first owner sends `goto` "p2"
- **THEN** the guest receives no message `goto` and the stored guest link shares "p1" only

#### Scenario: A goto to an unknown page is dropped
- **GIVEN** the owner leads on board "a" and a guest is connected
- **WHEN** the owner sends `goto` "nowhere"
- **THEN** the guest receives no message `goto`, and the owner receives no error and stays connected

#### Scenario: A present of an unknown frame is dropped
- **GIVEN** an owner and a guest on board "a"
- **WHEN** the owner sends `present` "nowhere"
- **THEN** the guest receives no message `slide`

#### Scenario: Facilitation messages take a token of the rate
- **GIVEN** a server whose rate is 5 messages a second, an owner leading and a guest on board "a" of pages "p1" and "p2"
- **WHEN** the owner sends twenty `goto` messages at once, alternating "p1" and "p2"
- **THEN** the guest receives at most five messages `goto`, and the owner receives no error `rate-limited` and stays connected

### Requirement: Facilitation is not an undo step

Turning leading on or off, being taken to a page, and following a presentation SHALL record no step: Cmd/Ctrl+Z after them SHALL undo the gesture made before them, for the facilitator as for a follower.

#### Scenario: Undo after being led undoes the gesture before
- **GIVEN** Bob (guest) has created a Post-it on "Today" from the toolbar, then Ada has led him to "Target" and back to "Today"
- **WHEN** Bob presses Cmd/Ctrl+Z then Cmd/Ctrl+Shift+Z
- **THEN** the Post-it is gone on both pages after the undo, and back on both pages after the redo

#### Scenario: Undo after leading undoes the gesture before
- **GIVEN** Ada has created a Post-it from the toolbar, then pressed "Lead the workshop" twice
- **WHEN** Ada presses Cmd/Ctrl+Z then Cmd/Ctrl+Shift+Z
- **THEN** the Post-it is gone on both pages after the undo, and back on both pages after the redo
