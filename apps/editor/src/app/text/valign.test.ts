import { describe, expect, it } from 'vitest'
import { verticalOffset } from './valign'

// Spec `text-box`, "The text sits at the top, the middle or the bottom of its text frame": the
// offset of the block of lines from the top of its frame (design D3 and D4).
describe('The text sits at the top, the middle or the bottom of its text frame', () => {
	it('The top choice starts at the top edge of the frame', () => {
		expect(verticalOffset('top', 100, 40)).toBe(0)
	})

	it('The middle choice leaves (H - h) / 2 above the block', () => {
		expect(verticalOffset('middle', 100, 40)).toBe(30)
		expect(verticalOffset('middle', 70, 28)).toBe(21)
	})

	it('The bottom choice ends at the bottom edge of the frame', () => {
		expect(verticalOffset('bottom', 100, 40)).toBe(60)
		expect(verticalOffset('bottom', 70, 28)).toBe(42)
	})

	it('A text taller than its frame stays at the top whatever the choice', () => {
		for (const align of ['top', 'middle', 'bottom'] as const) {
			expect(verticalOffset(align, 40, 100)).toBe(0)
			expect(verticalOffset(align, 40, 40)).toBe(0)
		}
	})

	it('The offset is never negative and is finite for a zero frame', () => {
		for (const align of ['top', 'middle', 'bottom'] as const) {
			for (const [frame, block] of [
				[0, 0],
				[0, 10],
				[10, 0],
				[-5, 3],
				[Number.NaN, 3],
				[10, Number.NaN],
			] as const) {
				const offset = verticalOffset(align, frame, block)
				expect(Number.isFinite(offset)).toBe(true)
				expect(offset).toBeGreaterThanOrEqual(0)
			}
		}
		expect(verticalOffset('bottom', 10, 0)).toBe(10)
	})
})
