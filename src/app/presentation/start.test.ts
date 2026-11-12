import { describe, expect, it } from 'vitest'
import type { Box } from './fit'
import { type StartSlide, startSlide } from './start'

/** A slide of the sequence: the id of its frame, its page and its box in document units. */
function slide(id: string, page: string, x: number, y = 0, w = 1280, h = 720): StartSlide {
	return { id, page, x, y, w, h }
}

/** A part of the board far from every frame, in document units. */
const NOWHERE: Box = { x: 90000, y: 90000, w: 1000, h: 600 }

describe('The presentation starts from the panel, the keyboard and the menu', () => {
	it('The shortcut starts at the first slide', () => {
		const slides = [slide('A', 'p1', 0), slide('B', 'p1', 2000), slide('C', 'p2', 0)]
		// Present starts at the first slide whatever the page, the selection and the view.
		expect(startSlide(slides, 'first', 'p2', ['C'], { x: 0, y: 0, w: 1280, h: 720 })).toBe(0)
	})

	it('Present from here starts at the selected frame', () => {
		const slides = [slide('A', 'p1', 0), slide('B', 'p1', 2000), slide('C', 'p1', 4000)]
		expect(startSlide(slides, 'here', 'p1', ['B'], { x: 0, y: 0, w: 1280, h: 720 })).toBe(1)
		// The first slide, in the order of the sequence, whose frame is selected.
		expect(startSlide(slides, 'here', 'p1', ['post', 'C', 'B'], NOWHERE)).toBe(1)
	})

	it('Present from here starts at the frame in view', () => {
		const slides = [slide('A', 'p1', 0), slide('B', 'p1', 2000)]
		// The view shows the whole of "B" and a corner of "A".
		const visible: Box = { x: 1100, y: -100, w: 2400, h: 1000 }
		expect(startSlide(slides, 'here', 'p1', [], visible)).toBe(1)
		// On a tie, the earlier slide of the sequence.
		const both: Box = { x: -10000, y: -10000, w: 40000, h: 40000 }
		expect(startSlide(slides, 'here', 'p1', [], both)).toBe(0)
	})

	it('Present from here on a page without a visible frame', () => {
		const slides = [slide('A', 'p1', 0), slide('B', 'p2', 0), slide('C', 'p2', 2000)]
		expect(startSlide(slides, 'here', 'p2', [], NOWHERE)).toBe(1)
	})

	it('Present from here on a page without frames starts at the first slide', () => {
		const slides = [slide('A', 'p1', 0)]
		expect(startSlide(slides, 'here', 'p2', [], { x: 0, y: 0, w: 1280, h: 720 })).toBe(0)
	})

	it('Nothing starts without a frame', () => {
		expect(startSlide([], 'first', 'p1', [], NOWHERE)).toBeNull()
		expect(startSlide([], 'here', 'p1', [], NOWHERE)).toBeNull()
	})
})
