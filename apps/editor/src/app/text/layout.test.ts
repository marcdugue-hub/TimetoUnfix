import { describe, expect, it } from 'vitest'
import type { TextSpec } from './fit'
import { type Measure, TextLayout } from './layout'

/**
 * What the core is told about the drawn text of a shape (`text-box-autofit`, design D3): the used
 * rectangle of a label laid out in the default area of its kind, the natural extent of a name, and
 * nothing for a shape whose box the user stored. The measure is a fake: the layout is the
 * browser's, and what is tested here is which rectangle and which width the page asks for.
 */

/** The label of a Governance bar: `(4, 2, 400, 40)` from its origin for a 452 by 44 shape. */
const LABEL: TextSpec = {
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

/** The name of an avatar: one line at 8, under a field 96 wide. */
const NAME: TextSpec = {
	...LABEL,
	minFont: 8,
	maxFont: 8,
	padding: 0,
	placement: { type: 'below', gap: 4, width: 96 },
	plain: true,
	align: 'center',
}

/** The used rectangle the fake reports for the text it is given. */
const USED = { width: 38, height: 26.2 }
/** The natural extent the fake reports for a text on one line. */
const NATURAL = { width: 20, height: 10.4 }

function fake(): Measure & { usedCalls: Array<[number, number]>; naturalCalls: number[] } {
	const usedCalls: Array<[number, number]> = []
	const naturalCalls: number[] = []
	return {
		usedCalls,
		naturalCalls,
		setFont() {},
		setHtml() {},
		height: (size) => size * 1.3,
		wordWidth: (size) => size,
		natural(size) {
			naturalCalls.push(size)
			return { ...NATURAL }
		},
		used(size, width) {
			usedCalls.push([size, width])
			return { ...USED }
		},
	}
}

/** A layout over the fake measure, with a codec that reads every text as empty: the fake does not
 * look at the HTML. */
function layoutWith(measure: Measure): TextLayout {
	return new TextLayout({ read: () => ({ paragraphs: [] }) } as never, measure)
}

describe('The rectangle the core is told about a text', () => {
	it('the extent of a label is the used rectangle of the default area', () => {
		const measure = fake()
		const layout = layoutWith(measure)
		// A shape with no text box reports the used rectangle, measured in the content width of the
		// default area: (400 - 2 * 4).
		expect(layout.extentOf(LABEL, 'Ops', 452, 44)).toEqual(USED)
		expect(measure.usedCalls).toEqual([[14, 392]])
		// A shape whose box the user stored reports nothing: its box is not computed.
		const stored = layout.extentOf(LABEL, 'Ops', 452, 44, undefined, {
			x: 0.2,
			y: 0.1,
			w: 0.5,
			h: 0.5,
		})
		expect(stored).toBeUndefined()
		expect(measure.usedCalls).toHaveLength(1)
	})

	it('a label uses the area of its kind, a name its field', () => {
		const measure = fake()
		const layout = layoutWith(measure)
		// The name of an avatar keeps its natural extent, cut at the width of the field.
		expect(layout.extentOf(NAME, 'Alice', 20, 20)).toEqual({ width: 20, height: 10.4 })
		expect(measure.naturalCalls).toEqual([8])
		expect(measure.usedCalls).toEqual([])
	})
})
