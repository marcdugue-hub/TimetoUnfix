import { describe, expect, it } from 'vitest'
import { starterDocument, starterFrame } from './starter'

/** The default size of the `baseStronglyAligned` row of the table (`crates/board-model/src/definitions.rs`). */
const BASE = { w: 416, h: 400 }

/** The board area of the default Playwright window (1280 by 720, less the 128-pixel palette). */
const LARGE: [number, number] = [1152, 720]
/** The board area of a 500 by 360 window: too small for the Base at 100 % with the margin. */
const SMALL: [number, number] = [372, 360]
/** Smaller than the Base at the 5 % bound of the camera. */
const TINY: [number, number] = [10, 10]

/** The camera the core builds from a `setCamera` input. */
function cameraOf(
	frame: { centerX: number; centerY: number; zoom: number },
	area: [number, number],
) {
	const [width, height] = area
	return {
		x: frame.centerX - width / (2 * frame.zoom),
		y: frame.centerY - height / (2 * frame.zoom),
		zoom: frame.zoom,
	}
}

/** The margins, in screen pixels, between the drawn Base and the edges of a board area. */
function marginsOf(
	frame: { centerX: number; centerY: number; zoom: number },
	area: [number, number],
) {
	const [width, height] = area
	const camera = cameraOf(frame, area)
	const left = (frame.centerX - BASE.w / 2 - camera.x) * camera.zoom
	const right = width - (frame.centerX + BASE.w / 2 - camera.x) * camera.zoom
	const top = (frame.centerY - BASE.h / 2 - camera.y) * camera.zoom
	const bottom = height - (frame.centerY + BASE.h / 2 - camera.y) * camera.zoom
	return { left, right, top, bottom }
}

describe('A window opened without a file starts on one Strongly Aligned Base', () => {
	it('A fresh window holds one Strongly Aligned Base', () => {
		const doc = starterDocument(BASE, 'baseStronglyAligned')
		expect(doc.shapes).toEqual([
			{
				id: 'baseStronglyAligned-0',
				kind: 'baseStronglyAligned',
				x: 0,
				y: 0,
				w: BASE.w,
				h: BASE.h,
			},
		])
		expect(doc.shapes[0]).not.toHaveProperty('parent')
		expect(doc.shapes[0]).not.toHaveProperty('text')
	})

	it('issues the next id after the starting Base', () => {
		expect(starterDocument(BASE, 'baseStronglyAligned').nextId).toBe(1)
	})

	it('takes the size of its kind, not a copy of it', () => {
		const doc = starterDocument({ w: 300, h: 200 }, 'baseStronglyAligned')
		expect(doc.shapes[0]).toMatchObject({ w: 300, h: 200 })
	})
})

describe('The framing of the starting Base', () => {
	it('keeps 100 % and centres the Base in a large area', () => {
		const frame = starterFrame(LARGE[0], LARGE[1], BASE)
		expect(frame.zoom).toBe(1)
		const camera = cameraOf(frame, LARGE)
		// The centre of the Base is the centre of the area.
		expect(camera.x + LARGE[0] / 2 / camera.zoom).toBeCloseTo(BASE.w / 2, 10)
		expect(camera.y + LARGE[1] / 2 / camera.zoom).toBeCloseTo(BASE.h / 2, 10)
	})

	it('reduces the zoom in a 372 by 360 board area, with 32 pixels on each side', () => {
		const frame = starterFrame(SMALL[0], SMALL[1], BASE)
		expect(frame.zoom).toBeLessThan(1)
		expect(frame.zoom).toBeCloseTo(0.74, 10)
		const m = marginsOf(frame, SMALL)
		expect(m.left).toBeGreaterThanOrEqual(32)
		expect(m.right).toBeGreaterThanOrEqual(32)
		expect(m.top).toBeGreaterThanOrEqual(32)
		expect(m.bottom).toBeGreaterThanOrEqual(32)
		expect(m.left).toBeCloseTo(m.right, 6)
		expect(m.top).toBeCloseTo(m.bottom, 6)
	})

	it('never zooms above 100 %, however large the area is', () => {
		expect(starterFrame(4000, 3000, BASE).zoom).toBe(1)
	})

	it('stops at 5 % when the area is too small for the margin', () => {
		const frame = starterFrame(TINY[0], TINY[1], BASE)
		expect(frame.zoom).toBe(0.05)
	})

	it('keeps the centre of the Base in every case', () => {
		for (const area of [LARGE, SMALL, TINY]) {
			const frame = starterFrame(area[0], area[1], BASE)
			expect(frame.centerX).toBe(BASE.w / 2)
			expect(frame.centerY).toBe(BASE.h / 2)
		}
	})
})
