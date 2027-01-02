import { describe, expect, it } from 'vitest'
import { placeSubPalette } from './place'

/** The board area every test uses: 1000 by 800, at the origin of the screen. */
const BOARD = { x: 0, y: 0, w: 1000, h: 800 }
/** A toolbar of 100 by 40, and the button of 20 by 20 that opens a palette, centred in it. */
const BAR = { x: 400, y: 300, w: 100, h: 40 }
const TRIGGER = { x: 430, y: 310, w: 20, h: 20 }
const PALETTE = { w: 150, h: 200 }

const place = (over: Partial<Parameters<typeof placeSubPalette>[0]> = {}) =>
	placeSubPalette({ board: BOARD, bar: BAR, trigger: TRIGGER, palette: PALETTE, ...over })

/** The gap between the palette and the toolbar, measured between their border boxes. */
function gapOnScreen(placement: ReturnType<typeof place>): number {
	return placement.side === 'above' ? -(placement.top + PALETTE.h) - 1 : placement.top - (BAR.h - 1)
}

describe('A secondary palette is placed from its toolbar', () => {
	it('opens above the toolbar when the palette fits there', () => {
		expect(place().side).toBe('above')
	})

	it('leaves a gap of eight screen pixels between the two border boxes', () => {
		expect(gapOnScreen(place())).toBe(8)
	})

	it('opens below the toolbar when there is no room above', () => {
		const placement = place({ bar: { ...BAR, y: 40 } })
		expect(placement.side).toBe('below')
		expect(gapOnScreen(placement)).toBe(8)
	})

	it('centres the palette on the button that opened it', () => {
		// 430 + 10 - 75 = 365 in client pixels; the padding box of the toolbar starts at 401.
		expect(place().left).toBe(365 - 401)
	})

	it('keeps the palette inside the board on the right', () => {
		const placement = place({ trigger: { ...TRIGGER, x: 950 } })
		// 1000 - 8 - 150 = 842 in client pixels.
		expect(placement.left).toBe(842 - 401)
	})

	it('keeps the palette inside the board on the left', () => {
		const placement = place({ trigger: { ...TRIGGER, x: 0 } })
		expect(placement.left).toBe(8 - 401)
	})

	it('gives the room left on the side it opens on', () => {
		// Above: the top of the bar, less the gap and the margin of the board.
		expect(place().maxHeight).toBe(300 - 8 - 8)
		// Below: the bottom of the bar, the gap, and the margin of the board.
		expect(place({ bar: { ...BAR, y: 40 } }).maxHeight).toBe(800 - 8 - (40 + 40 + 8))
	})

	it('keeps the palette inside the board when neither side has room', () => {
		const placement = place({ bar: { ...BAR, y: 10 }, palette: { w: 150, h: 700 } })
		expect(placement.side).toBe('below')
		expect(placement.maxHeight).toBe(800 - 8 - (10 + 40 + 8))
		expect(placement.top).toBe(40 - 1 + 8)
	})
})
