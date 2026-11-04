import { describe, expect, it } from 'vitest'
import { checkSize, MAX_PIXELS, MAX_SIDE, pixelSize, SCALES } from './size'

describe('the size of a PNG', () => {
	it('offers the scales 1, 2 and 4', () => {
		expect(SCALES).toEqual([1, 2, 4])
	})

	it('is the box times the scale rounded up to a whole pixel', () => {
		expect(pixelSize({ w: 364, h: 108 }, 1)).toEqual({ w: 364, h: 108 })
		expect(pixelSize({ w: 364, h: 108 }, 2)).toEqual({ w: 728, h: 216 })
		expect(pixelSize({ w: 400, h: 200 }, 4)).toEqual({ w: 1600, h: 800 })
		expect(pixelSize({ w: 100.2, h: 50.5 }, 2)).toEqual({ w: 201, h: 101 })
	})

	it('does not round a whole number up because of a float error', () => {
		expect(pixelSize({ w: 0.1 + 0.2 + 363.7, h: 108.00000000001 }, 1)).toEqual({ w: 364, h: 108 })
	})

	it('accepts a size within the limits', () => {
		expect(checkSize({ w: 10_000, h: 6_000 })).toBe('ok')
		expect(checkSize({ w: MAX_SIDE, h: 6_000 })).toBe('ok')
	})

	it('refuses more than 16 384 pixels on a side', () => {
		expect(MAX_SIDE).toBe(16_384)
		expect(checkSize({ w: 20_000, h: 12_000 })).toBe('tooLarge')
		expect(checkSize({ w: 16_385, h: 10 })).toBe('tooLarge')
		expect(checkSize({ w: 10, h: 16_385 })).toBe('tooLarge')
	})

	it('refuses more than 100 megapixels even when no side passes the limit', () => {
		expect(MAX_PIXELS).toBe(100_000_000)
		expect(checkSize({ w: 12_000, h: 9_000 })).toBe('tooLarge')
		expect(checkSize({ w: 10_000, h: 10_000 })).toBe('ok')
		expect(checkSize({ w: 10_000, h: 10_001 })).toBe('tooLarge')
	})
})
