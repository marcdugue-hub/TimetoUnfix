import { describe, expect, it } from 'vitest'
import { usedOf } from './measure'

/**
 * The rectangle a laid-out text takes (`text-box-autofit`, design D3): what the box of an auto
 * label hugs. The browser gives the lines; the arithmetic is here, so that it is testable with no
 * layout engine.
 */

/** A line box in the coordinates of the client, starting at the content left of the element. */
const line = (top: number, width: number, height = 17) =>
	({ left: 100, top, right: 100 + width, bottom: top + height }) as const

/** The block of the measuring element: as wide as the box it was given, 4 lines of 18.2. */
const block = { left: 100, top: 0, right: 260, bottom: 54.6 }

describe('The rectangle a laid-out text takes', () => {
	it('used is the widest line and the used height', () => {
		// Three lines in a 160-wide box: the widest is 140, not the whole text and not the box, and
		// the height is the one of the block the text was laid out in, which is what the fit reads.
		const used = usedOf([line(0, 140), line(18.2, 120), line(36.4, 60)], block)
		expect(used.width).toBeCloseTo(140, 6)
		expect(used.height).toBeCloseTo(54.6, 6)
		expect(used.width).toBeLessThan(block.right - block.left)
	})

	it('used with one line is the letters', () => {
		const used = usedOf([line(0, 38.2)], { ...block, top: 0, bottom: 18.2 })
		expect(used.width).toBeCloseTo(38.2, 6)
		expect(used.height).toBeCloseTo(18.2, 6)
	})

	it('used of a centred line is the letters, not the distance to the content left', () => {
		// The line of a centred paragraph: it starts at 173 of the content and is 38.2 wide.
		const centred = { left: 273, top: 0, right: 273 + 38.2, bottom: 17 } as const
		const used = usedOf([centred], { ...block, top: 0, bottom: 18.2 })
		expect(used.width).toBeCloseTo(38.2, 6)
	})

	it('used height is the height of the line boxes when the letters start below them', () => {
		// A font whose ascent and descent are smaller than the line height (DejaVu Sans at 14 px):
		// the rect of each line starts a half-leading of 1 below the top of its line box.
		const one = usedOf([line(1, 38.2)], { ...block, top: 0, bottom: 18.2 })
		expect(one.height).toBeCloseTo(18.2, 6)
		expect(one.width).toBeCloseTo(38.2, 6)
		expect(one.left).toBeCloseTo(0, 6)
		const three = usedOf([line(1, 140), line(19.2, 120), line(37.4, 60)], block)
		expect(three.height).toBeCloseTo(54.6, 6)
		expect(three.width).toBeCloseTo(140, 6)
		expect(three.left).toBeCloseTo(0, 6)
	})
})
