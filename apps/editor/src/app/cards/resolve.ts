import type { Candidate, CommandError } from '../../core-pkg/board'
import { type Card, type CardLanguage, DECKS } from './catalog'

/** An error of the page about a card, in the shape of the errors of the core. */
function notFound(
	message: string,
	pointer: string,
	candidates: Candidate[],
): { error: CommandError } {
	return { error: { code: 'notFound', message, pointer, candidates } }
}

/**
 * The official card a command names by its deck and its file (change `agent-commands`, design
 * D12), or the `notFound` error with the cards of the deck (or the decks) as candidates.
 */
export function findCard(deck: string, file: string): { card: Card } | { error: CommandError } {
	const found = DECKS.find((d) => d.id === deck)
	if (!found) {
		return notFound(
			`The deck ${deck} does not exist; the decks are ${DECKS.map((d) => d.id).join(', ')}.`,
			'/card/deck',
			DECKS.map((d) => ({ id: d.id, path: d.names.en })),
		)
	}
	const card = found.cards.find((c) => c.file === file)
	if (!card) {
		return notFound(
			`The deck ${deck} holds no card ${file}; use one of its files.`,
			'/card/file',
			found.cards.map((c) => ({ id: c.file, path: `${deck}/${c.titles.en}` })),
		)
	}
	return { card }
}

function isLanguage(value: string | undefined): value is CardLanguage {
	return value === 'en' || value === 'fr'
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
	const wanted = isLanguage(requested)
		? requested
		: isLanguage(documentLanguage)
			? documentLanguage
			: 'en'
	return card[wanted] ? wanted : 'en'
}
