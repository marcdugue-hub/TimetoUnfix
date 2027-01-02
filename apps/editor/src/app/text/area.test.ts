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

describe('A stored text box', () => {
	it('replaces the insets of a label and is multiplied by the size of the shape', () => {
		const area = textArea(INSIDE, 143, 226, { x: 0.2, y: 0.1, w: 0.5, h: 0.25 })
		expect(area.x).toBeCloseTo(28.6, 10)
		expect(area.y).toBeCloseTo(22.6, 10)
		expect(area.w).toBeCloseTo(71.5, 10)
		expect(area.h).toBeCloseTo(56.5, 10)
	})

	it('is used in document units for an avatar', () => {
		const area = textArea(BELOW, 20, 20, { x: -20, y: 5, w: 40, h: 10.4 })
		expect(area).toEqual({ x: -20, y: 5, w: 40, h: 10.4 })
	})

	it('keeps the default of its kind with no box', () => {
		expect(textArea(INSIDE, 143, 226, undefined)).toEqual(textArea(INSIDE, 143, 226))
		expect(textArea(BELOW, 40, 40, undefined)).toEqual(textArea(BELOW, 40, 40))
	})
})

describe('A free shape carries a label edited like a Crew label', () => {
	const FREE: TextSpec = {
		...INSIDE,
		maxFont: 16,
		area: { top: 0, right: 0, bottom: 0, left: 0 },
	}

	it('The text of a diamond stays in its inscribed area', () => {
		const spec = { ...FREE, areaShare: { top: 0.25, right: 0.25, bottom: 0.25, left: 0.25 } }
		expect(textArea(spec, 140, 100)).toEqual({ x: 35, y: 25, w: 70, h: 50 })
		// The shares follow a resize.
		expect(textArea(spec, 280, 200)).toEqual({ x: 70, y: 50, w: 140, h: 100 })
	})

	it('The text of a triangle sits in its lower half', () => {
		const spec = { ...FREE, areaShare: { top: 0.5, right: 0.25, bottom: 0, left: 0.25 } }
		expect(textArea(spec, 120, 104)).toEqual({ x: 30, y: 52, w: 60, h: 52 })
	})
})
