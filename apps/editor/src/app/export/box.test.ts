import { describe, expect, it } from 'vitest'
import { headReach } from '../board/arrowheads'
import { SHADOW } from '../board/shadow'
import { exportBox, MARGIN, shadowExtent } from './box'

describe('the box of the export', () => {
	it('is the box of one shape plus 32 units on each side', () => {
		const box = exportBox([{ rect: { x: 100, y: 200, w: 300, h: 44 }, shadow: false }])
		expect(MARGIN).toBe(32)
		expect(box).toEqual({ x: 68, y: 168, w: 364, h: 108 })
	})

	it('is the union of the boxes of all the shapes', () => {
		const box = exportBox([
			{ rect: { x: 0, y: 0, w: 100, h: 50 }, shadow: false },
			{ rect: { x: 300, y: -40, w: 20, h: 20 }, shadow: false },
		])
		expect(box).toEqual({ x: -32, y: -72, w: 384, h: 154 })
	})

	it('has no box for an empty list', () => {
		expect(exportBox([])).toBeNull()
	})

	it('takes the shadow extent from the constants of the shared filter', () => {
		// Three standard deviations on each side, plus the offset below.
		expect(shadowExtent()).toBe(3 * SHADOW.stdDeviation + SHADOW.dy)
		const plain = exportBox([{ rect: { x: 100, y: 200, w: 300, h: 44 }, shadow: false }])
		const shadowed = exportBox([{ rect: { x: 100, y: 200, w: 300, h: 44 }, shadow: true }])
		const e = shadowExtent()
		expect(shadowed).toEqual({
			x: (plain?.x ?? 0) - e,
			y: (plain?.y ?? 0) - e,
			w: (plain?.w ?? 0) + 2 * e,
			h: (plain?.h ?? 0) + 2 * e,
		})
	})

	it('holds a horizontal shadow offset', () => {
		// The shadow falls to the right too (change `shadow-direction`, design D2): the extent takes
		// the larger of the two offsets, so a horizontal offset alone widens the box.
		expect(shadowExtent({ ...SHADOW, dx: 10, dy: 0 })).toBe(3 * 5 + 10)
		expect(shadowExtent({ ...SHADOW, dx: 0, dy: 10 })).toBe(3 * 5 + 10)
		const e = shadowExtent()
		const box = exportBox([{ rect: { x: 0, y: 0, w: 10, h: 10 }, shadow: true }])
		expect(box).toEqual({ x: -e - 32, y: -e - 32, w: 10 + 2 * e + 64, h: 10 + 2 * e + 64 })
	})

	it('widens only for the shapes that cast a shadow', () => {
		const box = exportBox([
			{ rect: { x: 0, y: 0, w: 10, h: 10 }, shadow: true },
			{ rect: { x: 100, y: 0, w: 10, h: 10 }, shadow: false },
		])
		const e = shadowExtent()
		expect(box?.x).toBe(-e - 32)
		// The right side is the one of the shape without shadow: 110 + 32.
		expect((box?.x ?? 0) + (box?.w ?? 0)).toBe(142)
	})
})

describe('Every style of a connector is exported as drawn', () => {
	it('The view box holds the curve and the heads', () => {
		// The farthest a head reaches beyond its line: 2.5 widths on each side and half its outline.
		expect(headReach(2)).toBe(6)
		expect(headReach(20)).toBe(60)
		const rect = { x: 100, y: 100, w: 200, h: 0 }
		const plain = exportBox([{ rect, shadow: false }])
		const line = exportBox([{ rect, shadow: false, line: 20 }])
		expect(line).toEqual({
			x: (plain?.x ?? 0) - 60,
			y: (plain?.y ?? 0) - 60,
			w: (plain?.w ?? 0) + 120,
			h: (plain?.h ?? 0) + 120,
		})
	})
})

/** Spec `export` (change `connector-label`, design D10): the box holds the label of a connector. */
describe('The label of a connector is exported with its cut', () => {
	it('The view box holds the label', () => {
		// A straight connector from (100, 100) to (300, 100) whose label of three lines, 54.6 high
		// and 80 wide, is centred on (200, 100): its field reaches 27.3 above and below the route.
		const rect = { x: 100, y: 100, w: 200, h: 0 }
		const label = { x: 160, y: 72.7, w: 80, h: 54.6 }
		const box = exportBox([{ rect, shadow: false, line: 2, label }])
		expect(box).not.toBeNull()
		if (!box) return
		expect(box.y).toBeCloseTo(72.7 - MARGIN, 9)
		expect(box.y + box.h).toBeCloseTo(72.7 + 54.6 + MARGIN, 9)
		// Sideways, the heads still reach farther than the field.
		expect(box.x).toBe(100 - headReach(2) - MARGIN)
		expect(box.x + box.w).toBe(300 + headReach(2) + MARGIN)
	})
})
