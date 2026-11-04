import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DECKS } from './catalog'

/**
 * The catalog of the official cards (change `unfix-cards`, design D7). The test reads the disk,
 * and the catalog is hand-written data, so a card added or removed on one side only fails here.
 */

const ROOT = join(__dirname, '../../..')
const CARDS = join(ROOT, 'assets/cards')
const SOURCE = join(ROOT, 'unfix/cartes')

/** Every PNG under a directory, as paths relative to it, in a stable order. */
function pngs(dir: string): string[] {
	if (!existsSync(dir)) return []
	const out: string[] = []
	const walk = (rel: string) => {
		for (const name of readdirSync(join(dir, rel)).sort()) {
			const path = rel === '' ? name : `${rel}/${name}`
			if (statSync(join(dir, path)).isDirectory()) walk(path)
			else if (name.endsWith('.png')) out.push(path)
		}
	}
	walk('')
	return out
}

const claimed = (lang: 'en' | 'fr') =>
	DECKS.flatMap((deck) =>
		deck.cards.filter((card) => card[lang]).map((card) => `${lang}/${deck.id}/${card.file}`),
	)

describe('The catalog of the official cards', () => {
	it('holds the eight decks in the order of the cards README', () => {
		expect(DECKS.map((deck) => deck.id)).toEqual([
			'crew-types',
			'forum-types',
			'base-types',
			'dependency-breakers',
			'role-attributes',
			'participation-levels',
			'teaming-options',
			'time-commitments',
		])
		expect(DECKS.map((deck) => deck.names.en)).toEqual([
			'Crew Types',
			'Forum Types',
			'Base Types',
			'Dependency Breakers',
			'Role Attributes',
			'Participation Levels',
			'Teaming Options',
			'Time Commitments',
		])
		for (const deck of DECKS) expect(deck.names.fr.trim(), deck.id).not.toBe('')
	})

	it('holds 82 English and 79 French cards, the eight introductions included', () => {
		const all = DECKS.flatMap((deck) => deck.cards)
		expect(all.filter((card) => card.en)).toHaveLength(82)
		expect(all.filter((card) => card.fr)).toHaveLength(79)
		expect(DECKS.map((deck) => deck.cards.length)).toEqual([8, 11, 5, 21, 20, 7, 5, 5])
		const missing = DECKS.flatMap((deck) =>
			deck.cards.filter((card) => !card.fr).map((card) => `${deck.id}/${card.file}`),
		)
		expect(missing).toEqual([
			'role-attributes/135-your-role-1.png',
			'role-attributes/136-your-role-2.png',
			'role-attributes/137-your-role-3.png',
		])
	})

	it('starts every deck with its introduction card, which has no number', () => {
		for (const deck of DECKS) {
			expect(deck.cards[0]?.file, deck.id).toBe('000-cover.png')
			expect(deck.cards[0]?.number, deck.id).toBeNull()
			for (const card of deck.cards.slice(1)) expect(card.number, card.file).not.toBeNull()
		}
	})

	it('has a file on disk for every file a card claims', () => {
		for (const path of [...claimed('en'), ...claimed('fr')])
			expect(existsSync(join(CARDS, path)), path).toBe(true)
	})

	it('claims every PNG of assets/cards, and holds no Dutch card and no card back', () => {
		const found = pngs(CARDS)
		expect(found.filter((path) => !/^(en|fr)\//.test(path))).toEqual([])
		expect(found).toEqual([...claimed('en'), ...claimed('fr')].sort())
		expect(readdirSync(CARDS).sort()).toEqual(['en', 'fr'])
	})

	it('keeps every file identical to the official one', () => {
		for (const path of pngs(CARDS)) {
			const mine = readFileSync(join(CARDS, path))
			const official = readFileSync(join(SOURCE, path))
			expect(mine.equals(official), path).toBe(true)
		}
	})

	it('keeps every file under 20 MB', () => {
		for (const path of pngs(CARDS))
			expect(statSync(join(CARDS, path)).size, path).toBeLessThan(20e6)
	})

	it('gives every card a title in both languages and a unique number', () => {
		const numbers: number[] = []
		for (const deck of DECKS) {
			for (const card of deck.cards) {
				expect(card.titles.en.trim(), `${deck.id}/${card.file}`).not.toBe('')
				expect(card.titles.fr.trim(), `${deck.id}/${card.file}`).not.toBe('')
				if (card.number !== null) numbers.push(card.number)
			}
		}
		expect(numbers).toHaveLength(74)
		expect(new Set(numbers).size).toBe(74)
	})

	it('numbers each card as its file name does', () => {
		for (const deck of DECKS)
			for (const card of deck.cards)
				expect(Number(card.file.slice(0, 3)), `${deck.id}/${card.file}`).toBe(card.number ?? 0)
	})
})
