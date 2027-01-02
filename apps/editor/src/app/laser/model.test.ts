import { describe, expect, it } from 'vitest'
import * as model from './model'
import {
	AURA_OPACITY,
	AURA_RADIUS,
	canvasSize,
	DOT_RADIUS,
	prune,
	RED,
	RING_MS,
	RING_OPACITY_MAX,
	RING_RADIUS_MAX,
	RING_RADIUS_MIN,
	RING_STROKE_MAX,
	RING_STROKE_MIN,
	ringOpacity,
	ringProgress,
	ringRadius,
	ringStroke,
	TRAIL_MS,
	TRAIL_WIDTH_MAX,
	TRAIL_WIDTH_MIN,
	trailAlpha,
	trailWidth,
} from './model'

describe('The pointer of the mode', () => {
	it('is a red dot of ten screen pixels with a soft aura of 28', () => {
		expect(RED).toBe('#e11d1d')
		expect(DOT_RADIUS * 2).toBe(10)
		expect(AURA_RADIUS).toBe(28)
		expect(AURA_OPACITY).toBeCloseTo(0.28)
	})
})

describe('The pointer is a red dot over the drawing area', () => {
	it('The dot is 20 % more transparent', () => {
		const {
			DOT_OPACITY,
			AURA_OPACITY: aura,
			LASER_OPACITY,
		} = model as unknown as Record<string, number | undefined>
		expect(LASER_OPACITY).toBeCloseTo(0.8)
		expect(DOT_OPACITY).toBeCloseTo(0.8)
		expect(aura).toBeCloseTo(0.28)
	})
})

describe('The trail follows the pointer', () => {
	it('The trail is 20 % more transparent', () => {
		const { TRAIL_OPACITY } = model as unknown as Record<string, number | undefined>
		expect(TRAIL_OPACITY).toBeCloseTo(0.8)
		expect(Number(TRAIL_OPACITY) * trailAlpha(0)).toBeCloseTo(0.8)
		expect(trailAlpha(0)).toBe(1)
		expect(trailAlpha(300)).toBeCloseTo(0.5)
		expect(trailAlpha(600)).toBe(0)
	})
})

describe('A press makes a radar ring', () => {
	it('A new ring is 20 % more transparent', () => {
		expect(RING_OPACITY_MAX).toBeCloseTo(0.72)
		expect(ringOpacity(0)).toBeCloseTo(0.72)
		expect(ringOpacity(1)).toBe(0)
	})
})

describe('The life of a point and of a ring', () => {
	it('keeps a trail point for 600 milliseconds, no longer', () => {
		expect(TRAIL_MS).toBe(600)
		const now = 10_000
		const points = [{ t: now }, { t: now - 599 }, { t: now - 600 }, { t: now - 601 }]
		expect(prune(points, now, TRAIL_MS)).toEqual([{ t: now }, { t: now - 599 }])
	})

	it('keeps a ring for 700 milliseconds, no longer', () => {
		expect(RING_MS).toBe(700)
		const now = 10_000
		const rings = [{ t: now }, { t: now - 699 }, { t: now - 700 }]
		expect(prune(rings, now, RING_MS)).toEqual([{ t: now }, { t: now - 699 }])
	})

	it('keeps the points it is given, in order', () => {
		const points = [
			{ t: 4, x: 1 },
			{ t: 3, x: 2 },
		]
		expect(prune(points, 5, 600)).toEqual(points)
	})
})

describe('The trail', () => {
	it('thins from 8 to 1 pixel with age', () => {
		expect(TRAIL_WIDTH_MAX).toBe(8)
		expect(TRAIL_WIDTH_MIN).toBe(1)
		expect(trailWidth(0)).toBe(8)
		expect(trailWidth(300)).toBeCloseTo(4.5)
		expect(trailWidth(600)).toBe(1)
		expect(trailWidth(900)).toBe(1)
	})

	it('fades from opaque to transparent with age', () => {
		expect(trailAlpha(0)).toBe(1)
		expect(trailAlpha(300)).toBeCloseTo(0.5)
		expect(trailAlpha(600)).toBe(0)
		expect(trailAlpha(900)).toBe(0)
	})
})

describe('The radar ring', () => {
	it('takes 700 milliseconds from the first radius to the last', () => {
		expect(ringProgress(0)).toBe(0)
		expect(ringProgress(350)).toBeCloseTo(0.5)
		expect(ringProgress(700)).toBe(1)
		expect(ringProgress(900)).toBe(1)
	})

	it('expands from 8 to 64 pixels', () => {
		expect(ringRadius(0)).toBe(RING_RADIUS_MIN)
		expect(ringRadius(0.5)).toBeCloseTo(36)
		expect(ringRadius(1)).toBe(RING_RADIUS_MAX)
	})

	it('thins from 3 to 0.5 pixel and fades from 0.72 to nothing', () => {
		expect(RING_OPACITY_MAX).toBeCloseTo(0.72)
		expect(ringStroke(0)).toBe(RING_STROKE_MAX)
		expect(ringStroke(1)).toBe(RING_STROKE_MIN)
		expect(ringOpacity(0)).toBeCloseTo(RING_OPACITY_MAX)
		expect(ringOpacity(0.5)).toBeCloseTo(RING_OPACITY_MAX / 2)
		expect(ringOpacity(1)).toBe(0)
	})
})

describe('The canvas of the overlay', () => {
	it('covers the board area at a device pixel ratio of 1', () => {
		expect(canvasSize({ width: 800, height: 600 }, 1)).toEqual({ width: 800, height: 600 })
	})

	it('is twice its size on the screen at a device pixel ratio of 2', () => {
		expect(canvasSize({ width: 800, height: 600 }, 2)).toEqual({ width: 1600, height: 1200 })
		expect(canvasSize({ width: 800.4, height: 600.6 }, 2)).toEqual({ width: 1601, height: 1201 })
	})

	it('never gives an empty backing store', () => {
		expect(canvasSize({ width: 0, height: 0 }, 2)).toEqual({ width: 0, height: 0 })
		expect(canvasSize({ width: 0.2, height: 0.2 }, 1)).toEqual({ width: 0, height: 0 })
	})
})
