import { describe, expect, it } from 'vitest'
import { type Box, placeStyleBar } from './styleBarPlacement'

const ROOM = { width: 1000, height: 800 }
const BAR = { w: 200, h: 40 }

/** True when two boxes share some area. */
function overlap(a: Box, b: Box): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

describe('Selecting free shapes shows the shape style bar', () => {
	it('The style bar goes under the shapes when there is no room', () => {
		// Room above: the bar is above the shape, 12 pixels away, centred on it.
		expect(placeStyleBar({ x: 300, y: 300, w: 160, h: 100 }, BAR, ROOM)).toEqual({
			x: 280,
			y: 248,
		})
		// No room above: below it, 12 pixels under its bottom edge.
		expect(placeStyleBar({ x: 300, y: 10, w: 160, h: 100 }, BAR, ROOM)).toEqual({
			x: 280,
			y: 122,
		})
		// Kept inside the board, 8 pixels from its edges.
		expect(placeStyleBar({ x: -100, y: 300, w: 100, h: 100 }, BAR, ROOM).x).toBe(8)
	})

	it('The style bar appears for several free shapes', () => {
		const anchor = { x: 300, y: 300, w: 400, h: 100 }
		// The composition palette is above the box: the style bar goes below the box.
		const composition = { x: 380, y: 256, w: 240, h: 36 }
		const below = placeStyleBar(anchor, BAR, ROOM, composition)
		expect(below).toEqual({ x: 400, y: 412 })
		expect(overlap({ ...below, ...BAR }, composition)).toBe(false)
		// No room below the box: the bar goes above the composition palette.
		const low = { x: 300, y: 700, w: 400, h: 90 }
		const paletteAbove = { x: 380, y: 656, w: 240, h: 36 }
		const above = placeStyleBar(low, BAR, ROOM, paletteAbove)
		expect(above.y + BAR.h).toBeLessThanOrEqual(paletteAbove.y)
		expect(overlap({ ...above, ...BAR }, paletteAbove)).toBe(false)
		expect(overlap({ ...above, ...BAR }, low)).toBe(false)
	})
})
