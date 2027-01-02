import { describe, expect, it } from 'vitest'
import { type Box, fitSlide, slideCamera } from './fit'

/** The board of a window of 1280 by 800, right of the palette column, and the part left visible. */
const BOARD = { w: 1152, h: 800 }
const VISIBLE: Box = { x: 0, y: 66, w: 840, h: 668 }
const PLAN: Box = { x: 3000, y: 2000, w: 1280, h: 720 }

/** Where a document point lands on the board, for the camera `setCamera` places. */
function onScreen(camera: ReturnType<typeof slideCamera>, x: number, y: number) {
	const left = camera.centerX - BOARD.w / 2 / camera.zoom
	const top = camera.centerY - BOARD.h / 2 / camera.zoom
	return { x: (x - left) * camera.zoom, y: (y - top) * camera.zoom }
}

describe('A click on a slide goes to it', () => {
	it('The frame is centred in the visible part', () => {
		const camera = slideCamera(PLAN, BOARD, VISIBLE)
		const centre = onScreen(camera, PLAN.x + PLAN.w / 2, PLAN.y + PLAN.h / 2)
		expect(centre.x).toBeCloseTo(VISIBLE.x + VISIBLE.w / 2, 6)
		expect(centre.y).toBeCloseTo(VISIBLE.y + VISIBLE.h / 2, 6)
	})

	it('The frame fills the visible part less the margin on one axis', () => {
		const camera = slideCamera(PLAN, BOARD, VISIBLE)
		const w = PLAN.w * camera.zoom
		const h = PLAN.h * camera.zoom
		// 792 / 1280 = 0.61875 and 620 / 720 = 0.861: the width decides.
		expect(w).toBeCloseTo(VISIBLE.w - 48, 6)
		expect(h).toBeLessThanOrEqual(VISIBLE.h - 48)
		const tall = slideCamera({ x: 0, y: 0, w: 400, h: 900 }, BOARD, VISIBLE)
		expect(900 * tall.zoom).toBeCloseTo(VISIBLE.h - 48, 6)
		expect(400 * tall.zoom).toBeLessThanOrEqual(VISIBLE.w - 48)
	})

	it('The zoom stays within its bounds', () => {
		expect(slideCamera({ x: 0, y: 0, w: 16, h: 9 }, BOARD, VISIBLE).zoom).toBe(8)
		expect(slideCamera({ x: 0, y: 0, w: 160000, h: 90000 }, BOARD, VISIBLE).zoom).toBe(0.05)
	})
})

/** Where the frame lands on the screen under the fitted view `{ x, y, zoom }` (top left, zoom). */
function drawn(view: ReturnType<typeof fitSlide>, frame: Box) {
	return {
		left: (frame.x - view.x) * view.zoom,
		top: (frame.y - view.y) * view.zoom,
		w: frame.w * view.zoom,
		h: frame.h * view.zoom,
	}
}

describe('The presentation shows the slide alone, full screen', () => {
	it('The slide fills the screen', () => {
		const a: Box = { x: 0, y: 0, w: 1280, h: 720 }
		const view = fitSlide(a, { w: 1280, h: 800 })
		const box = drawn(view, a)
		expect(view.zoom).toBeCloseTo(1, 9)
		expect(box.left).toBeCloseTo(0, 9)
		expect(box.top).toBeCloseTo(40, 9)
		expect(box.left + box.w).toBeCloseTo(1280, 9)
		expect(box.top + box.h).toBeCloseTo(760, 9)
	})

	it('The zoom of a slide is not bound by the editor', () => {
		const a: Box = { x: 500, y: 300, w: 80, h: 45 }
		const view = fitSlide(a, { w: 1280, h: 800 })
		const box = drawn(view, a)
		expect(view.zoom).toBeCloseTo(16, 9)
		expect(box.w).toBeCloseTo(1280, 9)
		expect(box.h).toBeCloseTo(720, 9)
		expect(box.left).toBeCloseTo(0, 9)
		expect(box.top).toBeCloseTo(40, 9)
	})

	it('The slide follows a resize of the window', () => {
		const a: Box = { x: 0, y: 0, w: 1280, h: 720 }
		const view = fitSlide(a, { w: 1000, h: 800 })
		const box = drawn(view, a)
		expect(box.w).toBeCloseTo(1000, 9)
		expect(box.left).toBeCloseTo(0, 9)
		expect(box.top + box.h / 2).toBeCloseTo(400, 9)
	})
})
