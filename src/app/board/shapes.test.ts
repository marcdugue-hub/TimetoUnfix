import { describe, expect, it } from 'vitest'
import { polygonPoints } from './shapes'

describe('The four free shapes are four kinds of one table', () => {
	it('The diamond has its vertices on the middles of its sides', () => {
		expect(polygonPoints('diamond', 140, 100)).toEqual([
			{ x: 70, y: 0 },
			{ x: 140, y: 50 },
			{ x: 70, y: 100 },
			{ x: 0, y: 50 },
		])
	})

	it('The triangle points up', () => {
		expect(polygonPoints('triangle', 120, 104)).toEqual([
			{ x: 60, y: 0 },
			{ x: 120, y: 104 },
			{ x: 0, y: 104 },
		])
	})
})
