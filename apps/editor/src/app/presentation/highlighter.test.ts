import { describe, expect, it } from 'vitest'
import {
	HIGHLIGHTER_COLOR,
	HIGHLIGHTER_OPACITY,
	HIGHLIGHTER_WIDTH,
	Highlighter,
	strokePath,
} from './highlighter'

/** A view at 200 %, the screen starting at the document point (100, 50). */
const VIEW = { x: 100, y: 50, zoom: 2 }

describe('The highlighter draws over the slides until the end', () => {
	it('A drag draws a yellow stroke', () => {
		expect(HIGHLIGHTER_COLOR).toBe('#ffe14d')
		expect(HIGHLIGHTER_OPACITY).toBe(0.45)
		expect(HIGHLIGHTER_WIDTH).toBe(18)
		const h = new Highlighter()
		h.begin('p1', { x: 20, y: 40 }, VIEW)
		h.extend({ x: 60, y: 40 }, VIEW)
		h.extend({ x: 60, y: 80 }, VIEW)
		h.end()
		const strokes = h.strokesOn('p1')
		expect(strokes).toHaveLength(1)
		// 18 screen pixels at 200 %: 9 document units; the points are in document units.
		expect(strokes[0]?.width).toBe(9)
		expect(strokes[0]?.points).toEqual([
			{ x: 110, y: 70 },
			{ x: 130, y: 70 },
			{ x: 130, y: 90 },
		])
		expect(strokePath(strokes[0] ?? { pageId: '', width: 0, points: [] })).toBe(
			'M110 70 L130 70 L130 90',
		)
		// A press without a move is a round dot.
		h.begin('p1', { x: 0, y: 0 }, VIEW)
		h.end()
		const dot = h.strokesOn('p1')[1]
		expect(dot && strokePath(dot)).toBe('M100 50 L100 50')
		// A move after the end draws nothing.
		h.extend({ x: 90, y: 90 }, VIEW)
		expect(h.strokesOn('p1')[1]?.points).toHaveLength(1)
	})

	it('A stroke stays with its slide', () => {
		const h = new Highlighter()
		h.begin('p1', { x: 0, y: 0 }, VIEW)
		h.end()
		h.begin('p2', { x: 10, y: 10 }, { x: 0, y: 0, zoom: 1 })
		h.end()
		expect(h.strokesOn('p1').map((s) => s.points[0])).toEqual([{ x: 100, y: 50 }])
		expect(h.strokesOn('p2').map((s) => s.points[0])).toEqual([{ x: 10, y: 10 }])
		expect(h.strokesOn('p2')[0]?.width).toBe(18)
		expect(h.count()).toBe(2)
	})

	it('E erases every stroke', () => {
		const h = new Highlighter()
		h.begin('p1', { x: 0, y: 0 }, VIEW)
		h.end()
		h.begin('p2', { x: 0, y: 0 }, VIEW)
		h.end()
		h.erase()
		expect(h.count()).toBe(0)
		expect(h.strokesOn('p1')).toEqual([])
		expect(h.strokesOn('p2')).toEqual([])
	})
})
