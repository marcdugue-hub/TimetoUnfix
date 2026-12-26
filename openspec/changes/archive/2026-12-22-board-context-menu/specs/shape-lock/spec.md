## ADDED Requirements

### Requirement: Cut and Delete of the context menu are disabled on a locked selection

The items Cut and Delete of the context menu (see `stacking-order`) SHALL be disabled when every element of the selection is locked, a group counting by the elements it holds, and enabled as soon as one selected element is unlocked, where they act as their shortcuts do on a partly locked selection. Copy, Duplicate and Lock SHALL stay enabled on a locked selection.

#### Scenario: Cut and Delete are disabled on a locked Post-it
- **WHEN** a locked Post-it is selected and the user right clicks it
- **THEN** Cut and Delete are disabled, Copy, Duplicate and Unlock are enabled, and pressing Delete in the menu leaves the Post-it in place and the menu open

#### Scenario: Cut and Delete are enabled on a partly locked selection
- **WHEN** a locked Post-it and an unlocked Post-it are selected, the user right clicks the unlocked one and chooses Delete
- **THEN** both items were enabled, the unlocked Post-it is gone and the locked one is still in place

#### Scenario: Unlocking from the menu enables Cut and Delete
- **WHEN** a locked Post-it is selected, the user right clicks it, chooses Unlock and right clicks it again
- **THEN** Cut and Delete are enabled
