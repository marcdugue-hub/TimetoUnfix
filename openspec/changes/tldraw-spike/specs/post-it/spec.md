# Spec Delta

## Purpose

Defines the post-it: a resizable note holding formatted text that always fits inside the note. It carries the free-form annotation needs of an unFIX diagram.

## ADDED Requirements

### Requirement: Post-it text editing

The user SHALL be able to create a post-it, type text in it and apply bold and italic formatting to a part of that text.

#### Scenario: Type text in a new post-it
- **WHEN** the user creates a post-it and types a sentence
- **THEN** the sentence is displayed inside the post-it

#### Scenario: Bold part of the text
- **WHEN** the user selects one word of the text and applies bold
- **THEN** that word is displayed in bold and the rest of the text is unchanged

#### Scenario: Text is editable again after leaving edit mode
- **WHEN** the user leaves edit mode and double-clicks the post-it
- **THEN** the post-it is in edit mode with its text and formatting intact

### Requirement: Post-it resize

The user SHALL be able to resize a post-it by dragging its handles, and the content SHALL be kept.

#### Scenario: Enlarge a post-it
- **WHEN** the user drags a corner handle of a post-it outward
- **THEN** the post-it becomes larger and keeps its text and formatting

#### Scenario: Change the proportions
- **WHEN** the user drags a side handle of a post-it
- **THEN** only the dragged dimension changes

### Requirement: Text fits the post-it

The system SHALL adjust the font size of the text so that all of it is displayed inside the post-it, for any post-it size and any amount of text, as long as the font size stays within the supported range.

#### Scenario: Shrinking the post-it shrinks the text
- **WHEN** the user shrinks a post-it that holds a sentence that filled it
- **THEN** the font size decreases and the whole sentence is still displayed inside the post-it

#### Scenario: Enlarging the post-it enlarges the text
- **WHEN** the user enlarges a post-it that holds a short text
- **THEN** the font size increases and the text still fits inside the post-it

#### Scenario: Adding text reduces the font size
- **WHEN** the user types additional lines into a post-it that is already filled by its text
- **THEN** the font size decreases and all the text remains inside the post-it

#### Scenario: Deleting text enlarges the font
- **WHEN** the user deletes most of the text of a post-it
- **THEN** the font size increases and the remaining text fits inside the post-it
