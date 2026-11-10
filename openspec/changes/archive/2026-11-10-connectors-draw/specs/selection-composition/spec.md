## ADDED Requirements

### Requirement: The connection handles are for one element alone

The system SHALL draw no connection handle (see "A selected element shows four connection handles" in `connectors`) when the selection holds more than one shape: when it holds two or more units, while the composition palette is shown, and when it is one selected group, while the palette holds the Ungroup button. A shape of a group that the user reaches by going down into the group, so that it is the only selected shape, SHALL show its connection handles as any shape selected alone. A press on the composition palette SHALL never draw a connector.

#### Scenario: Two selected elements show no connection handle
- **WHEN** the user clicks a rectangle A, Shift-clicks a rectangle B, and then clicks A alone
- **THEN** while A and B are selected the composition palette is shown and no connection handle is drawn, and once A is selected alone its four connection handles are drawn and no palette is shown

#### Scenario: A selected group shows no connection handle
- **WHEN** the user clicks a rectangle of a group of two rectangles
- **THEN** the palette shows the Ungroup button and no connection handle is drawn

#### Scenario: A shape reached inside a group shows its handles
- **WHEN** the user clicks a rectangle of a group of two rectangles, then clicks the same rectangle again so that it is the only selected shape
- **THEN** the four connection handles of that rectangle are drawn
