import { describe, expect, test } from 'vitest'
import {
	clampFraction,
	ellipsePolygon,
	footprint,
	footprintBounds,
	footprintsOverlap,
	polygonsOverlap,
	rectPolygon,
	scaling,
	translateFootprint,
	translation,
} from './geometry'

const circle = (x: number, y: number, d = 100) => ellipsePolygon({ x, y, w: d, h: d })
const rect = (x: number, y: number, w: number, h: number, rotation = 0) =>
	rectPolygon({ x, y, w, h, rotation })
const fp = (base = circle(0, 0), ...members: ReturnType<typeof rect>[]) => footprint(base, members)

describe('footprint', () => {
	test('includes members that overhang the Base outline', () => {
		const base = circle(0, 0)
		const bar = rect(-50, 40, 200, 20)
		const bounds = footprintBounds(footprint(base, [bar]))
		expect(bounds.x).toBeCloseTo(-50, 6)
		expect(bounds.w).toBeCloseTo(200, 6)
		expect(footprintBounds(footprint(base, [])).w).toBeCloseTo(100, 1)
	})
})

describe('overlap', () => {
	test('ellipses overlap, touch and separate', () => {
		expect(polygonsOverlap(circle(0, 0), circle(90, 0))).toBe(true)
		expect(polygonsOverlap(circle(0, 0), circle(100, 0))).toBe(false)
		expect(polygonsOverlap(circle(0, 0), circle(101, 0))).toBe(false)
	})

	test('rectangle against ellipse uses the real outline, not the bounding box', () => {
		// Bounding boxes intersect in both cases; only the first shape really enters the circle.
		expect(polygonsOverlap(circle(0, 0), rect(88, 0, 20, 20))).toBe(true)
		expect(polygonsOverlap(circle(0, 0), rect(91, 0, 20, 20))).toBe(false)
		expect(polygonsOverlap(circle(0, 0), rect(100, 45, 50, 10))).toBe(false)
		expect(polygonsOverlap(circle(0, 0), rect(95, 45, 50, 10))).toBe(true)
	})

	test('rotated rectangle uses its rotated geometry', () => {
		const bar = rect(0, 0, 100, 20, Math.PI / 4)
		// Inside the bounding box of the rotated bar but beside it.
		expect(polygonsOverlap(bar, rect(60, 0, 10, 10))).toBe(false)
		expect(polygonsOverlap(bar, rect(40, 40, 10, 10))).toBe(true)
	})

	test('a footprint overlaps when any member overlaps', () => {
		const a = fp(circle(0, 0), rect(-20, 40, 200, 20))
		const b = fp(circle(250, 0))
		expect(footprintsOverlap(a, b)).toBe(false)
		const c = fp(circle(175, 0))
		expect(footprintsOverlap(a, c)).toBe(true)
	})
})

describe('clampFraction', () => {
	test('a translation stops at exact contact', () => {
		const a = fp(circle(0, 0))
		const b = fp(circle(250, 0))
		const move = translation(a, 300, 0)
		const t = clampFraction([move], [b])
		expect(t).toBeCloseTo(0.5, 4)
		expect(footprintsOverlap(move.at(t), b)).toBe(false)
		expect(footprintsOverlap(move.at(Math.min(1, t + 0.01)), b)).toBe(true)
	})

	test('a scale stops at exact contact', () => {
		const a = fp(rect(0, 0, 100, 100))
		const b = fp(rect(250, 0, 100, 100))
		const grow = scaling(a, { x: 0, y: 0 }, 4, 4)
		const t = clampFraction([grow], [b])
		// Width reaches 250 at scale 2.5, that is fraction (2.5 - 1) / (4 - 1).
		expect(t).toBeCloseTo(0.5, 4)
	})

	test('a set of shapes gets one result and stops together', () => {
		const a = fp(circle(0, 0))
		const free = fp(circle(0, 300))
		const blocker = fp(circle(250, 0))
		const moves = [translation(a, 300, 0), translation(free, 300, 0)]
		expect(clampFraction([moves[1] as (typeof moves)[0]], [blocker])).toBe(1)
		const t = clampFraction(moves, [blocker])
		expect(t).toBeCloseTo(0.5, 4)
		const [ma, mf] = moves as [(typeof moves)[0], (typeof moves)[0]]
		const offset = footprintBounds(mf.at(t)).x - footprintBounds(ma.at(t)).x
		expect(offset).toBeCloseTo(0, 6)
	})

	test('an unconstrained transform is returned in full', () => {
		const a = fp(circle(0, 0))
		const far = fp(circle(1000, 0))
		expect(clampFraction([translation(a, 100, 0)], [far])).toBe(1)
		expect(clampFraction([translation(a, 100, 0)], [])).toBe(1)
	})

	test('a pair already overlapping at the start does not constrain', () => {
		const a = fp(circle(0, 0))
		const overlapped = fp(circle(50, 0))
		expect(clampFraction([translation(a, -200, 0)], [overlapped])).toBe(1)
		// Another Base further away still constrains: the already overlapped one is ignored.
		const other = fp(circle(300, 0))
		const t = clampFraction([translation(a, 400, 0)], [overlapped, other])
		expect(t).toBeCloseTo(0.5, 4)
	})

	test('a large step cannot tunnel through a thin Base', () => {
		const a = fp(circle(0, 0))
		const thin = fp(rect(250, 0, 20, 100))
		const t = clampFraction([translation(a, 600, 0)], [thin])
		expect(t).toBeCloseTo(0.25, 4)
	})

	test('translateFootprint moves every piece', () => {
		const moved = translateFootprint(fp(circle(0, 0), rect(0, 0, 10, 10)), 5, 7)
		const b = footprintBounds(moved)
		expect(b.x).toBeCloseTo(5, 1)
		expect(b.y).toBeCloseTo(7, 1)
	})
})
