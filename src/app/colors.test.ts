import { describe, expect, it } from 'vitest'
import { dictionaries, type Language } from '../i18n'
import { darkerTone, ICON_COLORS, POST_IT_COLORS, WHITE } from './colors'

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

/** The colour a Post-it is drawn in when its shape holds none: the fill of its kind. */
const DEFAULT_FILL = '#fff3a0'

/** The border each colour of the palette is drawn with (postit-colors, design D3 and D4). */
const BORDERS: Record<string, string> = {
	[DEFAULT_FILL]: '#ccc280',
	'#ffd1dc': '#cca7b0',
	'#c7e9b8': '#9fba93',
	'#bfdcf5': '#99b0c4',
	'#ffd8a8': '#ccad86',
	'#dcdcdc': '#b0b0b0',
}

/** The relative luminance of a `#rrggbb`, as WCAG computes it. */
function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
	const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
	return 0.2126 * linear(r ?? 0) + 0.7152 * linear(g ?? 0) + 0.0722 * linear(b ?? 0)
}

/** The contrast ratio of two colours, always at least 1. */
function contrast(a: string, b: string): number {
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
	return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05)
}

/** The three channels of a `#rrggbb`, for a comparison channel by channel. */
function channels(hex: string): number[] {
	return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
}

describe('The palette of the colours of a Post-it', () => {
	it('holds six colour names, yellow first, in the order of the spec', () => {
		expect(POST_IT_COLORS.map((c) => c.key)).toEqual([
			'yellow',
			'pink',
			'green',
			'blue',
			'orange',
			'grey',
		])
		expect(POST_IT_COLORS.map((c) => c.nameKey)).toEqual([
			'postIt.yellow',
			'postIt.pink',
			'postIt.green',
			'postIt.blue',
			'postIt.orange',
			'postIt.grey',
		])
	})

	it('gives yellow no hex, so that the default lives in the definition alone', () => {
		expect(POST_IT_COLORS[0]?.hex).toBeUndefined()
		expect(POST_IT_COLORS.slice(1).map((c) => c.hex)).toEqual([
			'#ffd1dc',
			'#c7e9b8',
			'#bfdcf5',
			'#ffd8a8',
			'#dcdcdc',
		])
	})

	it('names the colours in both languages', () => {
		const names: Record<Language, string[]> = {
			en: ['Yellow', 'Pink', 'Green', 'Blue', 'Orange', 'Grey'],
			fr: ['Jaune', 'Rose', 'Vert', 'Bleu', 'Orange', 'Gris'],
		}
		for (const language of ['en', 'fr'] as const) {
			expect(
				POST_IT_COLORS.map((c) => dictionaries[language][c.nameKey]),
				language,
			).toEqual(names[language])
		}
	})
})

describe('The darker tone of a fill', () => {
	it('gives the border of every colour of the palette', () => {
		for (const [fill, border] of Object.entries(BORDERS)) {
			expect(darkerTone(fill), fill).toBe(border)
		}
	})

	it('is darker than its fill, channel by channel', () => {
		for (const hex of Object.keys(BORDERS)) {
			const tone = darkerTone(hex) ?? ''
			const [fill, border] = [channels(hex), channels(tone)]
			for (let i = 0; i < 3; i++) {
				expect(border[i], `${hex} channel ${i}`).toBeLessThan(fill[i] ?? 0)
			}
		}
	})

	it('leaves the text readable on every colour of the palette', () => {
		// A Post-it draws its text in the colour of its kind (spec `text-style`).
		const text = '#1f1f1f'
		for (const colour of POST_IT_COLORS) {
			const fill = colour.hex ?? DEFAULT_FILL
			expect(contrast(fill, text), colour.key).toBeGreaterThanOrEqual(7)
		}
	})

	it('has no tone for a value that is not a six-digit hex', () => {
		for (const value of ['red', '#fff', '#12345', '#1234567', 'rgb(0, 0, 0)', '']) {
			expect(darkerTone(value), value).toBeUndefined()
		}
	})
})
