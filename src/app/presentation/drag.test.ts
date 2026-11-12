import { describe, expect, it } from 'vitest'
import { dropIndex } from './drag'

/** The middles of three rows "A", "B" and "C", from the top. */
const MIDDLES = [10, 30, 50]

describe('Dragging a slide reorders the sequence', () => {
	it('The drop index follows the middles of the rows', () => {
		// "C" dropped above the middle of "A" goes first.
		expect(dropIndex(MIDDLES, 5, 2)).toBe(0)
		// "C" dropped between "A" and "B" goes second.
		expect(dropIndex(MIDDLES, 20, 2)).toBe(1)
		// "A" dropped below the middle of "C" goes last, between "B" and "C" second.
		expect(dropIndex(MIDDLES, 60, 0)).toBe(2)
		expect(dropIndex(MIDDLES, 40, 0)).toBe(1)
	})

	it('A drop at its own place gives the start index', () => {
		expect(dropIndex(MIDDLES, 29, 1)).toBe(1)
		expect(dropIndex(MIDDLES, 31, 1)).toBe(1)
		expect(dropIndex(MIDDLES, 12, 0)).toBe(0)
		expect(dropIndex(MIDDLES, 48, 2)).toBe(2)
	})
})
