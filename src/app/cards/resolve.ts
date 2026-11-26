import type { CommandError } from '../../core-pkg/board'
import type { Card, CardLanguage } from './catalog'

/**
 * The official card a command names by its deck and its file (change `agent-commands`, design
 * D12), or the `notFound` error with the cards of the deck (or the decks) as candidates.
 */
export function findCard(deck: string, file: string): { card: Card } | { error: CommandError } {
	void deck
	void file
	throw new Error('not implemented')
}

/**
 * The language of the picture of a card a command places: the one it asks, else the language of
 * the document, else English; English for a card with no French file (the rule of the dialog).
 */
export function cardLanguage(
	card: Card,
	requested: string | undefined,
	documentLanguage: string | undefined,
): CardLanguage {
	void card
	void requested
	void documentLanguage
	throw new Error('not implemented')
}
