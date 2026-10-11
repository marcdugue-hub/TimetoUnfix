import { describe, expect, test } from 'vitest'
import { BASE_TYPE, contactFraction, type Node, separationOffset, type World } from './world'

const node = (id: string, over: Partial<Node> = {}): Node => ({
	id,
	parentId: null,
	type: 'spike-crew',
	x: 0,
	y: 0,
	rotation: 0,
	w: 100,
	h: 30,
	...over,
})
const base = (id: string, x: number, y = 0, size = 100): Node =>
	node(id, { type: BASE_TYPE, x, y, w: size, h: size })
const world = (...nodes: Node[]): World => new Map(nodes.map((n) => [n.id, n]))

describe('contactFraction', () => {
	test('stops a moved Base at the contact fraction', () => {
		const w0 = world(base('a', 0), base('b', 250))
		const w1 = world(base('a', 300), base('b', 250))
		expect(contactFraction(w0, w1)).toBeCloseTo(0.5, 4)
	})

	test('counts a member that overhangs the outline', () => {
		const bar = node('bar', { parentId: 'a', x: -20, y: 40, w: 200 })
		const w0 = world(base('a', 0), bar, base('b', 250))
		const w1 = world(base('a', 300), bar, base('b', 250))
		// The bar ends at x = 180 + a.x; it touches b at a.x = 70, before the outline would.
		expect(contactFraction(w0, w1)).toBeCloseTo(70 / 300, 4)
	})

	test('applies one fraction to a free shape moved with a Base', () => {
		const w0 = world(base('a', 0), base('b', 250), node('free', { x: 0, y: -80 }))
		const w1 = world(base('a', 300), base('b', 250), node('free', { x: 300, y: -80 }))
		expect(contactFraction(w0, w1)).toBeCloseTo(0.5, 4)
	})

	test('a member growing in size is clamped like a move', () => {
		const bar0 = node('bar', { parentId: 'a', x: 10, y: 40, w: 80 })
		const w0 = world(base('a', 0), bar0, base('b', 250))
		const w1 = world(base('a', 0), { ...bar0, w: 400 }, base('b', 250))
		const t = contactFraction(w0, w1)
		// Width reaches 240 (bar ends at x = 250) at t = 160 / 320.
		expect(t).toBeCloseTo(0.5, 4)
	})

	test('a change of parent is not interpolated', () => {
		const w0 = world(base('a', 0), base('b', 250), node('bar', { parentId: 'a' }))
		const w1 = world(base('a', 0), base('b', 250), node('bar', { parentId: 'b', x: -200 }))
		expect(contactFraction(w0, w1)).toBe(1)
	})

	test('Bases that already overlap can move apart', () => {
		const w0 = world(base('a', 0), base('b', 50))
		const w1 = world(base('a', -300), base('b', 50))
		expect(contactFraction(w0, w1)).toBe(1)
	})
})

describe('separationOffset', () => {
	test('returns null when new content overlaps nothing', () => {
		const w = world(base('a', 0), base('copy', 400))
		expect(separationOffset(w, new Set(['copy']))).toBeNull()
	})

	test('moves new content out of the Base it overlaps', () => {
		const w = world(base('a', 0), base('copy', 40, 10))
		const offset = separationOffset(w, new Set(['copy']))
		expect(offset).not.toBeNull()
		const moved = new Map(w)
		moved.set('copy', base('copy', 40 + (offset?.dx ?? 0), 10 + (offset?.dy ?? 0)))
		expect(contactFraction(w, moved)).toBe(1)
		expect(Math.hypot(offset?.dx ?? 0, offset?.dy ?? 0)).toBeGreaterThan(50)
	})
})
