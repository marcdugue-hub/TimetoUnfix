import { describe, expect, it } from 'vitest'
import { EDGE_SPEED_MAX, EDGE_ZONE, edgeScrollStep } from './edgeScroll'

/**
 * Spec `board-interaction` (change `drag-edge-scroll`, design D3): the step of a frame from the
 * pointer and the board area, 32 pixels of band, 20 pixels per frame at the edge.
 */
const area = { width: 800, height: 600 }

describe('Dragging near the edge of the board area scrolls the board', () => {
	it('The band is 32 pixels deep and the cap 20 pixels per frame', () => {
		expect(EDGE_ZONE).toBe(32)
		expect(EDGE_SPEED_MAX).toBe(20)
	})

	it('Nothing scrolls in the middle of the area', () => {
		expect(edgeScrollStep({ x: 400, y: 300 }, area)).toEqual({ dx: 0, dy: 0 })
	})

	it('Nothing scrolls at the inner border of the band', () => {
		expect(edgeScrollStep({ x: 800 - 32, y: 300 }, area)).toEqual({ dx: 0, dy: 0 })
		expect(edgeScrollStep({ x: 32, y: 300 }, area)).toEqual({ dx: 0, dy: 0 })
		expect(edgeScrollStep({ x: 400, y: 32 }, area)).toEqual({ dx: 0, dy: 0 })
		expect(edgeScrollStep({ x: 400, y: 600 - 32 }, area)).toEqual({ dx: 0, dy: 0 })
	})

	it('The right edge scrolls right, half speed half way into the band', () => {
		expect(edgeScrollStep({ x: 800 - 16, y: 300 }, area)).toEqual({ dx: 10, dy: 0 })
	})

	it('The edge and beyond it scroll at the cap', () => {
		expect(edgeScrollStep({ x: 800, y: 300 }, area)).toEqual({ dx: 20, dy: 0 })
		expect(edgeScrollStep({ x: 900, y: 300 }, area)).toEqual({ dx: 20, dy: 0 })
		expect(edgeScrollStep({ x: -100, y: 300 }, area)).toEqual({ dx: -20, dy: 0 })
	})

	it('The left edge scrolls left', () => {
		expect(edgeScrollStep({ x: 16, y: 300 }, area)).toEqual({ dx: -10, dy: 0 })
	})

	it('The top edge scrolls up and the bottom edge down', () => {
		expect(edgeScrollStep({ x: 400, y: 16 }, area)).toEqual({ dx: 0, dy: -10 })
		expect(edgeScrollStep({ x: 400, y: 600 - 16 }, area)).toEqual({ dx: 0, dy: 10 })
		expect(edgeScrollStep({ x: 400, y: 700 }, area)).toEqual({ dx: 0, dy: 20 })
		expect(edgeScrollStep({ x: 400, y: -50 }, area)).toEqual({ dx: 0, dy: -20 })
	})

	it('A corner scrolls both axes', () => {
		expect(edgeScrollStep({ x: 16, y: 600 - 16 }, area)).toEqual({ dx: -10, dy: 10 })
	})

	it('The speed grows with the depth', () => {
		const shallow = edgeScrollStep({ x: 800 - 24, y: 300 }, area)
		const deep = edgeScrollStep({ x: 800 - 4, y: 300 }, area)
		expect(shallow.dx).toBeGreaterThan(0)
		expect(deep.dx).toBeGreaterThan(shallow.dx)
	})
})
