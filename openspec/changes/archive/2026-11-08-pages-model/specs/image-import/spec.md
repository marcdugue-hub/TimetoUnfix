# Spec Delta

## Purpose

Only the wording about the format version changes: a saved file now carries the format version 2 (see `document-file`).

## MODIFIED Requirements

### Requirement: The placement of images serves other image kinds without changing the images

The system SHALL place the shapes of a kind that shows a picture stored as an asset (see `shape-definitions`) with the one function that places the imported images, and SHALL NOT keep a second placement path for them: the kind to create, its picture size limit, its cascade step and, when its definition has them, its banner strip, its stack rule and its grid are data of its definition (the card of `unfix-cards` is the first user). The function SHALL create the shapes of one call as one undo step, give each its parent from its own center and its place in the paint order from the layer of its kind, select them and nothing else, and ignore an item whose asset the session does not hold. The input SHALL name the layout of the call: the cascade of "An imported image is placed at the center of the view" (the default, the one of the images), a stack that shifts the whole call by the cascade step for as long as a shape of the same kind has its center on the place of the call, or a grid in rows and columns centered on the place of the call. The kind `image` SHALL keep exactly its rules: it is never stacked and never placed in a grid, a size limit of 400 document units on the longer side, a cascade of 24 for the files of one import, no strip, and the same asset pipeline (limit, content decision, removal of metadata, sanitizing, shared assets). An old log of inputs, which names no kind and no layout, SHALL replay as before.

#### Scenario: Importing the same picture twice still stacks at the center
- **WHEN** the user imports the same PNG twice with the Import image button
- **THEN** the two images have the same center, the center of the view, and the document holds one asset

#### Scenario: Importing two files still cascades them
- **WHEN** the user imports a PNG and a JPEG in one import after a card was added at the center of the view
- **THEN** the PNG is centered on the center of the view, not shifted by the card, and the JPEG is 24 units right and 24 below it

#### Scenario: An image is not stacked by a card
- **WHEN** the user adds three cards and then imports a PNG
- **THEN** the image is centered on the center of the view, not shifted by the cards, and its size is that of its picture reduced to a longer side of 400 at most

#### Scenario: A card and an image are two kinds of one pipeline
- **WHEN** the user imports a PNG, adds a card, and saves
- **THEN** the document holds one image and one card, both name an asset, the archive holds both assets, and the manifest has the format version 2

#### Scenario: A deck is one undo step like an import
- **WHEN** the user adds a deck of cards and imports a PNG, and presses the undo shortcut once
- **THEN** the PNG is gone and the whole deck is still on the board
