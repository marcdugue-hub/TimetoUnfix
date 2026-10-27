import { describe, expect, it } from 'vitest'
import { boundsOf, centerOf, cornersOf, turnedPoint } from './rotation'

/** A 200 by 200 box at (100, 100) turned by `angle` degrees, in document units. */
const box = (angle: number) => ({ x: 100, y: 100, w: 200, h: 200, angle })

describe('rotation', () => {
	it('the_centre_of_a_turned_box_does_not_move', () => {
		// The core recomputes the origin when it turns a shape about its centre, so the box at 0
		// and the box at 90 describe the same centre.
		const flat = centerOf(box(0))
		expect(flat.x).toBeCloseTo(200, 9)
		expect(flat.y).toBeCloseTo(200, 9)
		const quarter = centerOf({ x: 300, y: 100, w: 200, h: 200, angle: 90 })
		expect(quarter.x).toBeCloseTo(flat.x, 9)
		expect(quarter.y).toBeCloseTo(flat.y, 9)
	})

	it('the_corners_of_a_turned_box_are_turned_about_its_centre', () => {
		const flat = cornersOf(box(0))
		expect(flat.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
			[100, 100],
			[300, 100],
			[300, 300],
			[100, 300],
		])
		const quarter = cornersOf({ x: 300, y: 100, w: 200, h: 200, angle: 90 })
		// The same four points, a quarter turn around the centre (200, 200).
		expect(quarter.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
			[300, 100],
			[300, 300],
			[100, 300],
			[100, 100],
		])
		// Every corner stays at the same distance from the centre.
		const c = centerOf(box(0))
		for (const p of quarter) {
			expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeCloseTo(Math.SQRT2 * 100, 6)
		}
	})

	it('the_bounds_of_a_turned_box_hold_the_four_corners', () => {
		expect(boundsOf(box(0))).toEqual({ x: 100, y: 100, w: 200, h: 200 })
		const turned = boundsOf(box(45))
		const side = 200 * Math.SQRT2
		expect(turned.w).toBeCloseTo(side, 6)
		expect(turned.h).toBeCloseTo(side, 6)
		expect(turned.w).toBeGreaterThan(200)
		expect(turned.h).toBeGreaterThan(200)
		// It is centred on the centre of the shape and holds every corner.
		const c = centerOf(box(45))
		expect(turned.x + turned.w / 2).toBeCloseTo(c.x, 6)
		expect(turned.y + turned.h / 2).toBeCloseTo(c.y, 6)
		for (const p of cornersOf(box(45))) {
			expect(p.x).toBeGreaterThanOrEqual(turned.x - 1e-9)
			expect(p.x).toBeLessThanOrEqual(turned.x + turned.w + 1e-9)
			expect(p.y).toBeGreaterThanOrEqual(turned.y - 1e-9)
			expect(p.y).toBeLessThanOrEqual(turned.y + turned.h + 1e-9)
		}
	})

	it('a_local_point_is_turned_with_the_shape', () => {
		// A point of the shape's own frame, measured from its origin.
		const at = turnedPoint(box(0), { x: 0, y: 0 })
		expect(at.x).toBeCloseTo(100, 9)
		expect(at.y).toBeCloseTo(100, 9)
		const far = turnedPoint(box(0), { x: 200, y: 200 })
		expect(far.x).toBeCloseTo(300, 9)
		expect(far.y).toBeCloseTo(300, 9)
		// At 90 degrees the local centre (100, 100) is at the world centre (200, 200) of a box
		// whose origin is (300, 100).
		const turned = turnedPoint({ x: 300, y: 100, w: 200, h: 200, angle: 90 }, { x: 100, y: 100 })
		expect(turned.x).toBeCloseTo(200, 9)
		expect(turned.y).toBeCloseTo(200, 9)
	})
})
