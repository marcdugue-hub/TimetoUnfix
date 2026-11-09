import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { type Key, type Language, translate } from '../i18n'
import { ColorPalette } from './ColorPalette'

// The pictograms are parsed with the DOMParser of the browser when their module loads; the swatches
// draw none, so the server render replaces the module with an empty one.
vi.mock('./icons', () => ({ iconNode: () => undefined }))

/** The fifteen swatches of a picker, then the twelve light tones, in the order of `shape-toolbar`. */
const PICKER = [
	'000000',
	'6b6b6b',
	'ffffff',
	'bf3a39',
	'a85104',
	'896301',
	'6a6d00',
	'227901',
	'057957',
	'087679',
	'0470a5',
	'334fb8',
	'6c3faf',
	'a243a1',
	'b63a79',
]
const LIGHT = [
	'ffe2df',
	'fee3d4',
	'fbe7c4',
	'eaeec8',
	'd9f2d3',
	'ccf5e1',
	'c3f4f6',
	'd6edfe',
	'e1e9fe',
	'ece5fe',
	'fddefb',
	'fee0eb',
]

const LIGHT_NAMES: Record<Language, string[]> = {
	en: [
		'Light red',
		'Light orange',
		'Light ochre',
		'Light olive',
		'Light green',
		'Light emerald',
		'Light turquoise',
		'Light blue',
		'Light indigo',
		'Light violet',
		'Light magenta',
		'Light pink',
	],
	fr: [
		'Rouge clair',
		'Orange clair',
		'Ocre clair',
		'Olive clair',
		'Vert clair',
		'Émeraude clair',
		'Turquoise clair',
		'Bleu clair',
		'Indigo clair',
		'Violet clair',
		'Magenta clair',
		'Rose clair',
	],
}

/** The swatches of the open palette rendered on the server: their test ids and names, in order. */
function swatches(language: Language, light: boolean): { id: string; name: string }[] {
	const markup = renderToStaticMarkup(
		createElement(ColorPalette, {
			value: undefined,
			label: 'Icon color',
			paletteLabel: 'Icon colors',
			t: (key: Key) => translate(language, key),
			open: true,
			onToggle: () => {},
			onClose: () => {},
			onChoose: () => {},
			light,
		}),
	)
	const buttons = [...markup.matchAll(/<button\b[^>]*>/g)].map((m) => m[0])
	return buttons
		.map((tag) => ({
			id: /data-testid="([^"]*)"/.exec(tag)?.[1] ?? '',
			name: /aria-label="([^"]*)"/.exec(tag)?.[1] ?? '',
		}))
		.filter((b) => b.id.startsWith('color-'))
}

describe('The color palette holds three neutrals and twelve hues in a strong and a light tone', () => {
	it('A picker that asks for a fill shows the light block after the fifteen swatches', () => {
		const shown = swatches('en', true)
		expect(shown.map((b) => b.id)).toEqual([...PICKER, ...LIGHT].map((hex) => `color-${hex}`))
		expect(shown.slice(15).map((b) => b.name)).toEqual(LIGHT_NAMES.en)
	})

	it('A picker that does not ask for a fill shows only the fifteen swatches', () => {
		expect(swatches('en', false).map((b) => b.id)).toEqual(PICKER.map((hex) => `color-${hex}`))
	})
})

describe('The shape toolbar and the palette colors are named in both languages', () => {
	it('The light tones are named in both languages', () => {
		for (const language of ['en', 'fr'] as const) {
			const shown = swatches(language, true)
			expect(shown, language).toHaveLength(27)
			expect(
				shown.slice(15).map((b) => b.name),
				language,
			).toEqual(LIGHT_NAMES[language])
			expect(new Set(shown.map((b) => b.name)).size, language).toBe(27)
		}
	})
})
