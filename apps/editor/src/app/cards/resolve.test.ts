import { describe, expect, it } from 'vitest'
import { DECKS } from './catalog'
import { cardLanguage, findCard } from './resolve'

const card = (deck: string, file: string) => {
	const found = DECKS.find((d) => d.id === deck)?.cards.find((c) => c.file === file)
	if (!found) throw new Error(`no card ${deck}/${file}`)
	return found
}

describe('The board resolves the official cards of a command', () => {
	it('An unknown card is refused by the page', () => {
		const found = findCard('crew-types', '999-nothing.png')
		if (!('error' in found)) throw new Error('the card was found')
		expect(found.error.code).toBe('notFound')
		expect(found.error.pointer).toBe('/card/file')
		const crewTypes = DECKS.find((d) => d.id === 'crew-types')?.cards ?? []
		expect(found.error.candidates?.map((c) => c.id)).toEqual(crewTypes.map((c) => c.file))
		const deck = findCard('nothing', '001-value-stream-crew.png')
		if (!('error' in deck)) throw new Error('the deck was found')
		expect(deck.error.pointer).toBe('/card/deck')
		expect(deck.error.candidates?.map((c) => c.id)).toEqual(DECKS.map((d) => d.id))
		const known = findCard('crew-types', '001-value-stream-crew.png')
		expect('card' in known && known.card.number).toBe(1)
	})

	it('A French card is placed in a French document', () => {
		const stream = card('crew-types', '001-value-stream-crew.png')
		expect(cardLanguage(stream, undefined, 'fr')).toBe('fr')
		expect(cardLanguage(stream, 'en', 'fr')).toBe('en')
		expect(cardLanguage(stream, 'fr', undefined)).toBe('fr')
		expect(cardLanguage(stream, undefined, undefined)).toBe('en')
		// A blank role card has no French file: it is placed in English.
		expect(cardLanguage(card('role-attributes', '135-your-role-1.png'), 'fr', 'fr')).toBe('en')
	})
})
