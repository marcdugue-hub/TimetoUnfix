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

/** The markup of an open palette with the given extra props, rendered on the server. */
function palette(
	props: Partial<Parameters<typeof ColorPalette>[0]>,
	language: Language = 'en',
): string {
	return renderToStaticMarkup(
		createElement(ColorPalette, {
			value: undefined,
			label: 'Icon color',
			paletteLabel: 'Icon colors',
			t: (key: Key) => translate(language, key),
			open: true,
			onToggle: () => {},
			onClose: () => {},
			onChoose: () => {},
			...props,
		}),
	)
}

/** Every button of the markup: its test id, its name and whether it is pressed, in order. */
function buttons(markup: string): { id: string; name: string; pressed: boolean }[] {
	return [...markup.matchAll(/<button\b[^>]*>/g)].map((m) => ({
		id: /data-testid="([^"]*)"/.exec(m[0])?.[1] ?? '',
		name: /aria-label="([^"]*)"/.exec(m[0])?.[1] ?? '',
		pressed: /aria-pressed="true"/.test(m[0]),
	}))
}

const BRAND_AND_RED = [
	{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
	{ slot: 4, hex: '#c0392b' },
]

describe('Every color picker of the shared palette shows the document colors', () => {
	it('A new document shows no Document colors row', () => {
		for (const documentColors of [undefined, []]) {
			const markup = palette({ documentColors })
			expect(markup).not.toContain('Document colors')
			expect(markup).not.toContain('doc-color-')
		}
	})

	it('Two filled slots show two swatches in slot order', () => {
		const markup = palette({ documentColors: BRAND_AND_RED })
		expect(markup).toMatch(/role="group"[^>]*aria-label="Document colors"/)
		const all = buttons(markup)
		const documentRow = all.filter((b) => b.id.startsWith('doc-color-'))
		expect(documentRow).toEqual([
			{ id: 'doc-color-1', name: 'Brand', pressed: false },
			{ id: 'doc-color-4', name: '#c0392b', pressed: false },
		])
		// After the fifteen swatches.
		const first = all.findIndex((b) => b.id === 'doc-color-1')
		expect(all.slice(0, first).filter((b) => b.id.startsWith('color-'))).toHaveLength(15)
		expect(markup).toContain('data-color="#0a7f5c"')
		expect(markup).toContain('data-color="#c0392b"')
		// The French name of the group.
		expect(palette({ documentColors: BRAND_AND_RED }, 'fr')).toMatch(
			/role="group"[^>]*aria-label="Couleurs du document"/,
		)
	})

	it('The row is in every picker of the shared palette', () => {
		const all = buttons(palette({ documentColors: [{ slot: 1, hex: '#0a7f5c' }], light: true }))
		const at = all.findIndex((b) => b.id === 'doc-color-1')
		expect(at).toBeGreaterThan(-1)
		expect(all.slice(0, at).filter((b) => b.id.startsWith('color-'))).toHaveLength(27)
	})
})

describe('A document color picked for an element follows its slot', () => {
	it('A matching hex without a reference presses no document swatch', () => {
		const all = buttons(
			palette({ value: '#6c3faf', documentColors: [{ slot: 2, hex: '#6c3faf' }] }),
		)
		expect(all.find((b) => b.id === 'color-6c3faf')?.pressed).toBe(true)
		expect(all.find((b) => b.id === 'doc-color-2')?.pressed).toBe(false)
	})
})

describe('The text color can be a document color', () => {
	it('The referenced text color is marked', () => {
		const all = buttons(
			palette({
				value: '#336699',
				documentColors: [{ slot: 2, hex: '#336699' }],
				markedSlot: 2,
				automatic: { label: 'Automatic', current: false, onChoose: () => {} },
			}),
		)
		expect(all.filter((b) => b.pressed).map((b) => b.id)).toEqual(['doc-color-2'])
	})
})
