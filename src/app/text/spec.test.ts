import { describe, expect, it } from 'vitest'
import type { ShapeDef } from '../../core-pkg/board'
import type { TextSpec } from './fit'
import { exactText, textSpecFor } from './spec'

/**
 * The text part a shape is drawn and measured with, at an imposed size (spec `text-style`, change
 * `text-size`, design D4). The definitions are hand-made rows with the ranges of the real kinds.
 */

const BASE: TextSpec = {
	minFont: 8,
	maxFont: 14,
	padding: 4,
	lineHeight: 1.3,
	area: { top: 2, right: 48, bottom: 2, left: 4 },
	align: 'left',
	color: '#000000',
	grow: false,
	opensOnCreate: false,
	placement: { type: 'inside' },
	plain: false,
}

const def = (text: TextSpec, marker?: { threshold: number; text: TextSpec }) =>
	({ text, marker }) as unknown as ShapeDef

const LABEL = def(BASE)
const POST_IT = def({ ...BASE, minFont: 8, maxFont: 72, grow: true })
const FREE_TEXT = def({ ...BASE, minFont: 8, maxFont: 72, autoFont: 16, grow: true })
const MARKER = def(BASE, {
	threshold: 100,
	text: {
		...BASE,
		minFont: 8,
		maxFont: 8,
		plain: true,
		placement: { type: 'below', gap: 4, width: 96 },
	},
})

const box = { w: 200, h: 200 }

describe('An imposed text size is fixed and never fitted', () => {
	it('An imposed size does not change with the box', () => {
		const cases: [ShapeDef, boolean, { w: number; h: number }][] = [
			[LABEL, false, box],
			[POST_IT, false, box],
			[FREE_TEXT, false, box],
			[FREE_TEXT, true, box],
			[MARKER, false, { w: 64, h: 64 }],
		]
		for (const [d, textFit, size] of cases) {
			const spec = textSpecFor(d, { ...size, textFit, fontSize: 20 })
			expect(spec?.minFont).toBe(20)
			expect(spec?.maxFont).toBe(20)
		}
		// With no size, the range of the kind as before.
		expect(textSpecFor(POST_IT, { ...box })?.maxFont).toBe(72)
		expect(textSpecFor(FREE_TEXT, { ...box })?.maxFont).toBe(16)
		expect(textSpecFor(MARKER, { w: 64, h: 64 })?.plain).toBe(true)
	})

	it('An imposed size keeps the growth of the kind', () => {
		// A Post-it at a size still only grows; an auto free text at a size takes its exact height.
		expect(exactText(textSpecFor(POST_IT, { ...box, fontSize: 24 }))).toBe(false)
		expect(exactText(textSpecFor(FREE_TEXT, { ...box, fontSize: 24 }))).toBe(true)
		expect(exactText(textSpecFor(FREE_TEXT, { ...box, textFit: true, fontSize: 24 }))).toBe(false)
		// Unchanged with no size.
		expect(exactText(textSpecFor(POST_IT, { ...box }))).toBe(false)
		expect(exactText(textSpecFor(FREE_TEXT, { ...box }))).toBe(true)
		expect(exactText(textSpecFor(FREE_TEXT, { ...box, textFit: true }))).toBe(false)
	})
})

describe('The document gives a text size to each family of elements', () => {
	it('Crew titles reach every Crew type', () => {
		const capability = { text: BASE, textFamily: 'crewTitle' } as unknown as ShapeDef
		const forum = { text: BASE, textFamily: 'forumTitle' } as unknown as ShapeDef
		const sizes = { crewTitle: 20 }
		const crew = textSpecFor(capability, { ...box }, sizes)
		expect(crew?.minFont).toBe(20)
		expect(crew?.maxFont).toBe(20)
		expect(crew?.imposed).toBe(true)
		// A Forum keeps the fit of its kind.
		const fitted = textSpecFor(forum, { ...box }, sizes)
		expect(fitted?.minFont).toBe(8)
		expect(fitted?.maxFont).toBe(14)
		expect(fitted?.imposed).toBeUndefined()
		// The element's own size still wins.
		expect(textSpecFor(capability, { ...box, fontSize: 9 }, sizes)?.maxFont).toBe(9)
	})
})
