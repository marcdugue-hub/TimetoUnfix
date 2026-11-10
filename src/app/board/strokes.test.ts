import { describe, expect, it } from 'vitest'
import { dashArray, STROKE_STYLES } from './strokes'

describe('The stroke style is solid, dashed or dotted', () => {
	it('The patterns come from one constant', () => {
		expect(STROKE_STYLES.solid).toBeNull()
		expect(STROKE_STYLES.dashed).toEqual({ on: 10, off: 6, cap: 'butt' })
		expect(STROKE_STYLES.dotted).toEqual({ on: 1, off: 4, cap: 'round' })
		for (const width of [1.5, 3, 5]) {
			expect(dashArray('solid', width)).toEqual({})
			expect(dashArray(undefined, width)).toEqual({})
			expect(dashArray('dashed', width)).toEqual({
				dasharray: `${10 * width} ${6 * width}`,
				linecap: 'butt',
			})
			expect(dashArray('dotted', width)).toEqual({
				dasharray: `${1 * width} ${4 * width}`,
				linecap: 'round',
			})
		}
		expect(dashArray('dashed', 3).dasharray).toBe('30 18')
		expect(dashArray('dashed', 5).dasharray).toBe('50 30')
		expect(dashArray('dotted', 3).dasharray).toBe('3 12')
		expect(dashArray('dashed', 1.5).dasharray).toBe('15 9')
	})
})
