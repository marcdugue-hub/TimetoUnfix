import { describe, expect, it } from 'vitest'
import { type Box, fitSlide } from './fit'
import { jumpToEnd, TRANSITION_MS, transitionBox, transitionView } from './transition'

/** The window of the scenarios, and two frames of one page. */
const SCREEN = { w: 1280, h: 800 }
const A: Box = { x: 0, y: 0, w: 1280, h: 720 }
const B: Box = { x: 2000, y: 1000, w: 320, h: 180 }

/** The document point at the centre of the screen under a view. */
function centre(view: { x: number; y: number; zoom: number }) {
	return { x: view.x + SCREEN.w / 2 / view.zoom, y: view.y + SCREEN.h / 2 / view.zoom }
}

describe('The transition follows the setting of the document', () => {
	it('An animated transition glides to the next frame', () => {
		const from = fitSlide(A, SCREEN)
		const to = fitSlide(B, SCREEN)
		expect(TRANSITION_MS).toBe(700)
		const start = transitionView(from, to, 0, SCREEN)
		expect(start.zoom).toBeCloseTo(from.zoom, 9)
		expect(start.x).toBeCloseTo(from.x, 9)
		expect(start.y).toBeCloseTo(from.y, 9)
		const middle = transitionView(from, to, 350, SCREEN)
		expect(middle.zoom).toBeGreaterThan(from.zoom)
		expect(middle.zoom).toBeLessThan(to.zoom)
		const c = centre(middle)
		expect(c.x).toBeGreaterThan(centre(from).x)
		expect(c.x).toBeLessThan(centre(to).x)
		for (const elapsed of [700, 900]) {
			const end = transitionView(from, to, elapsed, SCREEN)
			expect(end.zoom).toBeCloseTo(to.zoom, 9)
			expect(end.x).toBeCloseTo(to.x, 9)
			expect(end.y).toBeCloseTo(to.y, 9)
		}
		const hole = transitionBox(A, B, 700)
		expect(hole.x).toBeCloseTo(B.x, 9)
		expect(hole.w).toBeCloseTo(B.w, 9)
		const first = transitionBox(A, B, 0)
		expect(first.y).toBeCloseTo(A.y, 9)
		expect(first.h).toBeCloseTo(A.h, 9)
	})

	it('The zoom of a transition is even', () => {
		const from = { x: 0, y: 0, zoom: 1 }
		const to = { x: 100, y: 50, zoom: 4 }
		const middle = transitionView(from, to, 350, SCREEN)
		expect(Math.abs(middle.zoom - 2) / 2).toBeLessThan(0.01)
	})

	it('A key during a transition jumps to its end', () => {
		const from = fitSlide(A, SCREEN)
		const to = fitSlide(B, SCREEN)
		const end = jumpToEnd({ from, to, fromBox: A, toBox: B, start: 0 })
		expect(end).toEqual(to)
	})
})
