import { describe, expect, it } from 'vitest'
import type { DeviceClass } from './device'
import { type TouchCamera, TouchTracker } from './gestures'

/** A tracker over a board whose shapes cover x < 300; the camera starts at the origin, zoom 1. */
function tracker(cls: DeviceClass = 'tablet', start: TouchCamera = { x: 0, y: 0, zoom: 1 }) {
	const state = { camera: { ...start } }
	const t = new TouchTracker({
		deviceClass: () => cls,
		touchesBackground: (x) => x >= 300,
		camera: () => state.camera,
	})
	return { t, state }
}

/** The document point under a screen point for a camera. */
function docAt(c: TouchCamera, x: number, y: number) {
	return { x: c.x + x / c.zoom, y: c.y + y / c.zoom }
}

describe('TouchTracker, one finger', () => {
	it('a first finger on the background pans', () => {
		const { t } = tracker()
		expect(t.down(1, 400, 400).type).toBe('none')
		expect(t.move(1, 380, 410)).toEqual({ type: 'pan', dx: -20, dy: 10 })
		expect(t.move(1, 300, 410)).toEqual({ type: 'pan', dx: -80, dy: 0 })
		expect(t.up(1, 300, 410).type).toBe('none')
	})

	it('a first finger on a shape is forwarded on a tablet', () => {
		const { t } = tracker()
		expect(t.down(1, 100, 100).type).toBe('forward')
		expect(t.move(1, 150, 100).type).toBe('forward')
		expect(t.up(1, 150, 100).type).toBe('forward')
	})

	it('any first finger pans on a phone', () => {
		const { t } = tracker('phone')
		expect(t.down(1, 100, 100).type).toBe('none')
		expect(t.move(1, 150, 100)).toEqual({ type: 'pan', dx: 50, dy: 0 })
		expect(t.up(1, 150, 100).type).toBe('none')
	})

	it('a background tap without movement is forwarded as a click on a tablet', () => {
		const { t } = tracker()
		t.down(1, 400, 400)
		t.move(1, 402, 401)
		expect(t.up(1, 402, 401).type).toBe('click')
	})

	it('a background tap does nothing on a phone', () => {
		const { t } = tracker('phone')
		t.down(1, 400, 400)
		expect(t.up(1, 400, 400).type).toBe('none')
		t.down(2, 100, 100)
		expect(t.up(2, 100, 100).type).toBe('none')
	})

	it('a background swipe past 4 pixels is no click', () => {
		const { t } = tracker()
		t.down(1, 400, 400)
		t.move(1, 410, 400)
		expect(t.up(1, 400, 400).type).toBe('none')
	})
})

describe('TouchTracker, two fingers', () => {
	it('a second finger after a forwarded one gives cancelPress then pinch', () => {
		const { t } = tracker()
		expect(t.down(1, 100, 100).type).toBe('forward')
		expect(t.down(2, 200, 100).type).toBe('cancelPress')
		expect(t.move(2, 210, 100).type).toBe('pinch')
	})

	it('a second finger after a panning one gives no cancel', () => {
		const { t } = tracker()
		t.down(1, 400, 100)
		expect(t.down(2, 500, 100).type).toBe('none')
		expect(t.move(2, 510, 100).type).toBe('pinch')
	})

	it('spreading from 100 to 200 doubles the zoom and keeps the document point under the midpoint', () => {
		const start = { x: 10, y: 20, zoom: 1 }
		const { t } = tracker('tablet', start)
		t.down(1, 350, 400)
		t.down(2, 450, 400)
		const under = docAt(start, 400, 400)
		t.move(1, 300, 400)
		const a = t.move(2, 500, 400)
		expect(a.type).toBe('pinch')
		if (a.type !== 'pinch') return
		expect(a.camera.zoom).toBeCloseTo(2)
		const now = docAt(a.camera, 400, 400)
		expect(now.x).toBeCloseTo(under.x)
		expect(now.y).toBeCloseTo(under.y)
	})

	it('the zoom is kept within 0.05 and 8', () => {
		const { t } = tracker('tablet', { x: 0, y: 0, zoom: 1 })
		t.down(1, 400, 400)
		t.down(2, 600, 400)
		const a = t.move(2, 401, 400)
		expect(a.type === 'pinch' && a.camera.zoom).toBe(0.05)
		const b = t.move(2, 4400, 400)
		expect(b.type === 'pinch' && b.camera.zoom).toBe(8)
	})

	it('two fingers moving together pan by their displacement', () => {
		const start = { x: 0, y: 0, zoom: 2 }
		const { t } = tracker('tablet', start)
		t.down(1, 350, 400)
		t.down(2, 450, 400)
		t.move(1, 350, 480)
		const a = t.move(2, 450, 480)
		expect(a.type).toBe('pinch')
		if (a.type !== 'pinch') return
		expect(a.camera.zoom).toBeCloseTo(2)
		expect(a.camera.x).toBeCloseTo(0)
		expect(a.camera.y).toBeCloseTo(-40)
	})

	it('a third finger is ignored', () => {
		const { t } = tracker()
		t.down(1, 400, 400)
		t.down(2, 500, 400)
		expect(t.down(3, 600, 400).type).toBe('none')
		expect(t.move(3, 650, 400).type).toBe('none')
		expect(t.up(3, 650, 400).type).toBe('none')
		expect(t.move(2, 520, 400).type).toBe('pinch')
	})

	it('lifting one of two fingers ends the gesture', () => {
		const { t } = tracker()
		t.down(1, 400, 400)
		t.down(2, 500, 400)
		expect(t.up(2, 500, 400).type).toBe('none')
		expect(t.move(1, 300, 400).type).toBe('none')
		expect(t.up(1, 300, 400).type).toBe('none')
		expect(t.down(1, 400, 400).type).toBe('none')
		expect(t.move(1, 390, 400).type).toBe('pan')
	})

	it('the forwarded finger is still released to the core after a pinch', () => {
		const { t } = tracker()
		t.down(1, 100, 100)
		t.down(2, 200, 100)
		t.up(2, 200, 100)
		expect(t.up(1, 100, 100).type).toBe('forward')
	})
})
