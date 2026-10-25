import { describe, expect, it } from 'vitest'
import { dictionaries, type Language } from '../i18n'
import { ICON_COLORS, WHITE } from './colors'

/** The twelve swatches of the disc palette, in the order of the spec `shape-toolbar`. */
const HEX = [
	'#ffffff',
	'#d0d0d0',
	'#757575',
	'#000000',
	'#8d4540',
	'#7e5403',
	'#5c6413',
	'#236e44',
	'#006e6f',
	'#176490',
	'#4e5895',
	'#7a487c',
]

const NAMES: Record<Language, string[]> = {
	en: [
		'White',
		'Light grey',
		'Grey',
		'Black',
		'Brick',
		'Ochre',
		'Olive',
		'Forest',
		'Teal',
		'Steel',
		'Indigo',
		'Plum',
	],
	fr: [
		'Blanc',
		'Gris clair',
		'Gris',
		'Noir',
		'Brique',
		'Ocre',
		'Olive',
		'Forêt',
		'Sarcelle',
		'Acier',
		'Indigo',
		'Prune',
	],
}

describe('The palette of the disc colours', () => {
	it('holds twelve swatches in the order of the spec', () => {
		expect(ICON_COLORS.map((s) => s.hex)).toEqual(HEX)
	})

	it('gives each swatch a key of its own', () => {
		const keys = ICON_COLORS.map((s) => s.nameKey)
		expect(new Set(keys).size).toBe(12)
		expect(WHITE).toBe('#ffffff')
	})

	it('names the swatches in both languages', () => {
		for (const language of ['en', 'fr'] as const) {
			const names = ICON_COLORS.map((s) => dictionaries[language][s.nameKey])
			expect(names, language).toEqual(NAMES[language])
			expect(new Set(names).size, language).toBe(12)
		}
	})
})
