import { describe, expect, it } from 'vitest'
import { textArea } from './area'
import type { TextSpec } from './fit'

const INSIDE: TextSpec = {
	minFont: 8,
	maxFont: 14,
	padding: 4,
	lineHeight: 1.3,
	area: { top: 4, right: 4, bottom: 48, left: 4 },
	align: 'center',
	color: '#000',
	grow: false,
	opensOnCreate: false,
	placement: { type: 'inside' },
	plain: false,
}

const BELOW: TextSpec = {
	...INSIDE,
	minFont: 12,
	maxFont: 12,
	padding: 0,
	area: { top: 0, right: 0, bottom: 0, left: 0 },
	placement: { type: 'below', gap: 4, width: 96 },
	plain: true,
}

describe('The area of a text', () => {
	it('is the box less the insets for a text inside its shape', () => {
		expect(textArea(INSIDE, 143, 226)).toEqual({ x: 4, y: 4, w: 135, h: 174 })
	})

	it('never has a negative size inside a box smaller than its insets', () => {
		const area = textArea(INSIDE, 6, 20)
		expect(area.w).toBe(0)
		expect(area.h).toBe(0)
	})

	it('is a line of the given width under the shape for a text below it', () => {
		const area = textArea(BELOW, 40, 40)
		expect(area.w).toBe(96)
		expect(area.y).toBe(40 + 4)
		expect(area.h).toBeCloseTo(12 * 1.3, 10)
	})

	it('is centered on the shape for a text below it, whatever the width of the shape', () => {
		for (const w of [40, 41, 100]) {
			const area = textArea(BELOW, w, 40)
			expect(area.x + area.w / 2).toBeCloseTo(w / 2, 10)
		}
	})

	it('follows the height of the shape: the gap is under the bottom edge', () => {
		expect(textArea(BELOW, 40, 60).y).toBe(64)
	})

	it('ignores the insets for a text below its shape', () => {
		const odd: TextSpec = { ...BELOW, area: { top: 9, right: 9, bottom: 9, left: 9 } }
		expect(textArea(odd, 40, 40)).toEqual(textArea(BELOW, 40, 40))
	})
})
