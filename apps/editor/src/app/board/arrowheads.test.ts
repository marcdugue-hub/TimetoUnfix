import { describe, expect, it } from 'vitest'
import { ARROWHEADS, DEFAULT_HEADS, headAt, headDirections } from './arrowheads'

/**
 * Spec `connectors` (change `connector-style`, design D5): the arrowheads of a connector, in
 * multiples of the width of its line, pointing along the line where it reaches each end.
 */

type P = [number, number]

const round = (v: number) => Math.round(v * 100) / 100

/** The points of a head, rounded to a hundredth and sorted, so that a test reads a set. */
function sorted(points: readonly { x: number; y: number }[]): P[] {
	return points.map((p): P => [round(p.x), round(p.y)]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
}

const pt = (x: number, y: number) => ({ x, y })

describe('An arrowhead follows the line and its width', () => {
	it('An open arrow points along the last segment', () => {
		const head = headAt('arrow', pt(400, 150), pt(260, 150), 2)
		expect(head?.shape).toBe('arrow')
		expect(head?.filled).toBe(false)
		// The tip, and the two ends of the strokes 5 w back and 2.5 w on each side.
		expect(head?.points.map((p): P => [round(p.x), round(p.y)])[1]).toEqual([400, 150])
		expect(sorted(head?.points ?? [])).toEqual([
			[390, 145],
			[390, 155],
			[400, 150],
		])
	})

	it('A start head points away from the line', () => {
		const head = headAt('triangle', pt(260, 150), pt(400, 150), 2)
		expect(head?.shape).toBe('triangle')
		expect(head?.filled).toBe(true)
		expect(sorted(head?.points ?? [])).toEqual([
			[260, 150],
			[270, 145],
			[270, 155],
		])
	})

	it('A head follows the turn of the route', () => {
		const route: P[] = [
			[260, 150],
			[480, 150],
			[480, 300],
		]
		const directions = headDirections('elbow', route)
		expect(directions?.end).toEqual([pt(480, 300), pt(480, 150)])
		expect(directions?.start).toEqual([pt(260, 150), pt(480, 150)])
		const [tip, from] = directions?.end ?? [pt(0, 0), pt(0, 0)]
		const head = headAt('arrow', tip, from, 2)
		expect(sorted(head?.points ?? [])).toEqual([
			[475, 290],
			[480, 300],
			[485, 290],
		])
	})

	it('A head scales with the width of the line', () => {
		const head = headAt('arrow', pt(400, 150), pt(260, 150), 4)
		expect(sorted(head?.points ?? [])).toEqual([
			[380, 140],
			[380, 160],
			[400, 150],
		])
	})

	it('The circle and the diamond sit on the end point', () => {
		const circle = headAt('circle', pt(400, 150), pt(260, 150), 2)
		expect(circle?.shape).toBe('circle')
		expect(circle?.filled).toBe(true)
		expect(sorted(circle?.points ?? [])).toEqual([[396, 150]])
		expect(circle?.radius).toBe(4)
		const diamond = headAt('diamond', pt(400, 150), pt(260, 150), 2)
		expect(diamond?.filled).toBe(true)
		expect(diamond?.points.map((p): P => [round(p.x), round(p.y)])).toEqual([
			[400, 150],
			[394, 145],
			[388, 150],
			[394, 155],
		])
	})

	it('A route with no length draws no head', () => {
		expect(
			headDirections('elbow', [
				[300, 300],
				[300, 300],
			]),
		).toBeNull()
		expect(headDirections('straight', [])).toBeNull()
		expect(headAt('none', pt(400, 150), pt(260, 150), 2)).toBeNull()
		expect(headAt('arrow', pt(400, 150), pt(400, 150), 2)).toBeNull()
	})

	it('A head of a curve follows the tangent at each end', () => {
		const curve: P[] = [
			[260, 150],
			[360, 150],
			[280, 310],
			[380, 310],
		]
		expect(headDirections('curve', curve)).toEqual({
			start: [pt(260, 150), pt(360, 150)],
			end: [pt(380, 310), pt(280, 310)],
		})
		// A control point on its end: the chord gives the direction.
		const flat: P[] = [
			[300, 300],
			[300, 300],
			[500, 300],
			[500, 300],
		]
		expect(headDirections('curve', flat)).toEqual({
			start: [pt(300, 300), pt(500, 300)],
			end: [pt(500, 300), pt(300, 300)],
		})
	})

	it('The head sizes are one constant in widths', () => {
		expect(ARROWHEADS).toEqual({
			arrow: { length: 5, half: 2.5 },
			triangle: { length: 5, half: 2.5 },
			circle: { radius: 2 },
			diamond: { length: 6, half: 2.5 },
		})
		expect(DEFAULT_HEADS).toEqual({ start: 'none', end: 'arrow' })
	})
})

/** Spec `connectors` (change `edit-bezier-connectors`, design D2): the heads of an edited curve. */
describe('An edited curve is the line of the connector everywhere', () => {
	it('The end arrowhead follows the last control handle', () => {
		const route: P[] = [
			[300, 300],
			[350, 300],
			[375, 200],
			[400, 200],
			[425, 200],
			[450, 250],
			[500, 300],
		]
		const directions = headDirections('curve', route)
		expect(directions?.end).toEqual([pt(500, 300), pt(450, 250)])
		expect(directions?.start).toEqual([pt(300, 300), pt(350, 300)])
		const [tip, from] = directions?.end ?? [pt(0, 0), pt(0, 0)]
		const head = headAt('arrow', tip, from, 2)
		expect(sorted(head?.points ?? [])).toEqual([
			[489.39, 296.46],
			[496.46, 289.39],
			[500, 300],
		])
		// A last control handle on its end: the tangent comes from the previous distinct point.
		const flat: P[] = [...route.slice(0, 5), [500, 300], [500, 300]]
		expect(headDirections('curve', flat)?.end).toEqual([pt(500, 300), pt(425, 200)])
	})
})
