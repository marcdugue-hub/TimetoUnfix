import { describe, expect, it } from 'vitest'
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
