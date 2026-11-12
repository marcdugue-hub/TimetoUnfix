import { describe, expect, it } from 'vitest'
import { boxPageSize, framePageSize, PDF_MAX_POINTS } from './pdf'

const SIZE = 'The pages of a PDF have the size of their scope'

describe(SIZE, () => {
	it('Desktop: a frame of a 16:9 document gives a page of 960 by 540 points', () => {
		expect(framePageSize('16:9')).toEqual({ width: 960, height: 540 })
	})

	it('Desktop: a frame of a 4:3 document gives a page of 960 by 720 points', () => {
		expect(framePageSize('4:3')).toEqual({ width: 960, height: 720 })
	})

	it('Desktop: the whole drawing gives a page of its box', () => {
		expect(boxPageSize({ w: 364, h: 108 })).toEqual({ width: 273, height: 81 })
	})

	it('Desktop: a very large drawing is scaled down to the largest page', () => {
		expect(PDF_MAX_POINTS).toBe(14_400)
		const page = boxPageSize({ w: 40_064, h: 264 })
		expect(page.width).toBeCloseTo(14_400, 6)
		expect(page.height).toBeCloseTo(264 * 0.75 * (14_400 / (40_064 * 0.75)), 6)
		const tall = boxPageSize({ w: 100, h: 30_000 })
		expect(tall.height).toBeCloseTo(14_400, 6)
		expect(tall.width).toBeCloseTo(100 * (14_400 / 30_000), 6)
		// A box whose larger side is exactly the cap is not scaled.
		expect(boxPageSize({ w: 19_200, h: 100 })).toEqual({ width: 14_400, height: 75 })
	})
})
