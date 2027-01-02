import { describe, expect, it } from 'vitest'
import { dictionaries, type Language } from '../i18n'
import {
	darkerTone,
	HUES,
	LIGHT_COLORS,
	NEUTRALS,
	PICKER_COLORS,
	POST_IT_COLORS,
	WHITE,
} from './colors'
import { contrastRatio, oklabDistance } from './icons/contrast'

/** The three neutrals of the palette, in the order of the spec `shape-toolbar`. */
const NEUTRAL_TABLE = [
	{ hex: '#000000', nameKey: 'color.black' },
	{ hex: '#6b6b6b', nameKey: 'color.grey' },
	{ hex: '#ffffff', nameKey: 'color.white' },
]

/** The twelve hues of the owner's table (issue #138), strong then light tone, in order. */
const HUE_TABLE: [string, string, string][] = [
	['red', '#bf3a39', '#ffe2df'],
	['orange', '#a85104', '#fee3d4'],
	['ochre', '#896301', '#fbe7c4'],
	['olive', '#6a6d00', '#eaeec8'],
	['green', '#227901', '#d9f2d3'],
	['emerald', '#057957', '#ccf5e1'],
	['turquoise', '#087679', '#c3f4f6'],
	['blue', '#0470a5', '#d6edfe'],
	['indigo', '#334fb8', '#e1e9fe'],
	['violet', '#6c3faf', '#ece5fe'],
	['magenta', '#a243a1', '#fddefb'],
	['pink', '#b63a79', '#fee0eb'],
]

const capitalised = (key: string) => `${key[0]?.toUpperCase()}${key.slice(1)}`

/**
 * The seven Crew fills of the visual norm (V2 and the palette of `docs/business_needs/unfix/02-lire-le-schema.md`):
 * Value Stream, Governance, Platform, Facilitation, Experience, Partnership and Capability. Written
 * here because the page may not import the Rust table of definitions outside the gateway; the
 * Rust tests of that table guard the same fills on their side.
 */
const CREW_FILLS = ['#fad45a', '#5abdfa', '#5afa84', '#715afa', '#fa5ad0', '#e7fa5a', '#fa5a5a']

/** The white of a page and the board colour (V1, `docs/business_needs/unfix/02-lire-le-schema.md`). */
const PAGE = '#ffffff'
const BOARD = '#f2f2f2'

/** The strong tones of the exported table, after a check that the table holds twelve hues. */
function strongTones(): string[] {
	expect(HUES).toHaveLength(12)
	return HUES.map((hue) => hue.strong)
}

describe('The color palette holds three neutrals and twelve hues in a strong and a light tone', () => {
	it('The table holds the validated values', () => {
		expect(NEUTRALS).toEqual(NEUTRAL_TABLE)
		expect(HUES).toEqual(
			HUE_TABLE.map(([key, strong, light]) => ({
				key,
				strong,
				light,
				nameKey: `color.${key}`,
				lightNameKey: `color.light${capitalised(key)}`,
			})),
		)
		expect(PICKER_COLORS).toEqual([
			...NEUTRAL_TABLE,
			...HUE_TABLE.map(([key, strong]) => ({ hex: strong, nameKey: `color.${key}` })),
		])
		expect(LIGHT_COLORS).toEqual(
			HUE_TABLE.map(([key, , light]) => ({
				hex: light,
				nameKey: `color.light${capitalised(key)}`,
			})),
		)
		expect(WHITE).toBe('#ffffff')
	})

	it('Every strong tone reads on white', () => {
		for (const hex of strongTones()) {
			expect(contrastRatio(hex, PAGE), hex).toBeGreaterThanOrEqual(5.4)
		}
	})

	it('Every strong tone reads on the board', () => {
		for (const hex of strongTones()) {
			expect(contrastRatio(hex, BOARD), hex).toBeGreaterThanOrEqual(4.8)
		}
	})

	it('Indigo and Violet reach seven to one', () => {
		const deep = HUES.filter((hue) => hue.key === 'indigo' || hue.key === 'violet')
		expect(deep.map((hue) => hue.strong)).toEqual(['#334fb8', '#6c3faf'])
		for (const { strong } of deep) {
			expect(contrastRatio(strong, PAGE), strong).toBeGreaterThanOrEqual(7)
		}
	})

	it('Every strong tone stays away from the Crew fills', () => {
		for (const hex of strongTones()) {
			for (const crew of CREW_FILLS) {
				expect(oklabDistance(hex, crew), `${hex} to ${crew}`).toBeGreaterThanOrEqual(0.12)
			}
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
