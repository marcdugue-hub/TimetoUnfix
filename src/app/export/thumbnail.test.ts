import { describe, expect, it } from 'vitest'
import type { Rect } from './box'
import { THUMBNAIL_SIZE, thumbnailBox } from './thumbnail'

/** Asserts that `box` is `expected` to a thousandth of a unit. */
function expectBox(box: Rect | null, expected: Rect): void {
	expect(box).not.toBeNull()
	const got = box as Rect
	expect(Object.keys(got).sort()).toEqual(['h', 'w', 'x', 'y'])
	for (const key of ['x', 'y', 'w', 'h'] as const) expect(got[key]).toBeCloseTo(expected[key], 3)
}

describe('Each board row shows a preview of its first page', () => {
	it('A board row shows its first page — the box fits the content at 16:10', () => {
		// Padded by 8% of the larger side (80), then grown to 16:10 around its centre.
		const box = thumbnailBox({ x: 0, y: 0, w: 1000, h: 400 })
		expectBox(box, { x: -80, y: -162.5, w: 1160, h: 725 })
		expect(THUMBNAIL_SIZE).toEqual({ w: 320, h: 200 })
	})

	it('A board row shows its first page — a tiny drawing is not magnified', () => {
		// At least 320 by 200 board units around the centre of the content, so the scale stays 1.
		const box = thumbnailBox({ x: 10, y: 20, w: 40, h: 30 })
		expectBox(box, { x: -130, y: -65, w: 320, h: 200 })
	})

	it('A blank first page shows the placeholder — no content gives no box', () => {
		expect(thumbnailBox(null)).toBeNull()
	})
})
