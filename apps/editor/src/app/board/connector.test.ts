import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ShapeDef } from '../../core-pkg/board'
import init, { Board } from '../../core-pkg/board'
import {
	connectorAttributes,
	connectorHeads,
	connectorPath,
	labelCut,
	labelWidth,
} from './connector'

/** Spec `connectors` (change `connectors-model`, design D12): the drawing of a connector. */

let connector: ShapeDef | undefined

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	connector = new Board().definitions().kinds.find((d) => d.key === 'connector')
})

const def = (): ShapeDef => {
	if (!connector) throw new Error('no definition connector')
	return connector
}

describe('A connector is drawn black, 2 wide and solid by default', () => {
	it('A new connector is black, 2 wide and solid', () => {
		const attrs = connectorAttributes(def(), {})
		expect(attrs).toEqual({
			stroke: '#000000',
			'stroke-width': 2,
			fill: 'none',
			'stroke-linejoin': 'miter',
		})
		expect(attrs['stroke-dasharray']).toBeUndefined()
		expect(attrs['marker-start']).toBeUndefined()
		expect(attrs['marker-end']).toBeUndefined()
		// The default heads (spec `connectors` changed by `connector-style`, design D9): no head at
		// the start and an open arrow at the end, two strokes 10 long and 10 wide at the width 2,
		// drawn from the box of the route.
		const heads = connectorHeads(def(), {
			x: 300,
			y: 300,
			connector: {
				from: { x: 300, y: 300 },
				to: { x: 500, y: 400 },
				route: 'elbow',
				points: [
					[300, 300],
					[500, 300],
					[500, 400],
				],
			},
		})
		expect(heads.map((h) => [h.end, h.kind])).toEqual([['end', 'arrow']])
		expect(heads[0]?.tag).toBe('path')
		expect(heads[0]?.attrs).toEqual({
			d: 'M 205 90 L 200 100 L 195 90',
			stroke: '#000000',
			'stroke-width': 2,
			fill: 'none',
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		})
	})

	it('A style read from a file is drawn on a connector', () => {
		const attrs = connectorAttributes(def(), { stroke: '#bf3a39', strokeWidth: 4, dash: 'dashed' })
		expect(attrs).toMatchObject({
			stroke: '#bf3a39',
			'stroke-width': 4,
			fill: 'none',
			// The dash of the stroke styles of `shape-style`, in widths: 10 on, 6 off.
			'stroke-dasharray': '40 24',
		})
	})
})

describe('Each end of a connector is free or attached at an anchor', () => {
	it('A connector may have two free ends', () => {
		// The route of two free ends at (300, 300) and (500, 400), in the box of the route.
		expect(
			connectorPath(
				[
					[300, 300],
					[500, 300],
					[500, 400],
				],
				{ x: 300, y: 300 },
			),
		).toBe('M 0 0 L 200 0 L 200 100')
	})
})

describe('The curve route leaves each anchor perpendicular to its side', () => {
	it('A curve is drawn as one cubic curve', () => {
		expect(
			connectorPath(
				[
					[260, 150],
					[360, 150],
					[280, 310],
					[380, 310],
				],
				{ x: 260, y: 150 },
				'curve',
			),
		).toBe('M 0 0 C 100 0 20 160 120 160')
	})
})

/** Spec `connectors` (change `connector-label`, design D7): the field of a label and its cut. */
describe('The line of a connector is cut behind its label', () => {
	it('The line is cut behind the field', () => {
		const cut = labelCut(
			{ x: 330, y: 150 },
			{ w: 24, h: 18.2 },
			{ x: 260, y: 150, w: 140, h: 0 },
			12,
		)
		expect(cut).not.toBeNull()
		if (!cut) return
		expect(cut.field.x).toBeCloseTo(318, 9)
		expect(cut.field.y).toBeCloseTo(140.9, 9)
		expect(cut.field.w).toBeCloseTo(24, 9)
		expect(cut.field.h).toBeCloseTo(18.2, 9)
		// The hole is the field grown by 4 document units on each side.
		expect(cut.hole.x).toBeCloseTo(314, 9)
		expect(cut.hole.y).toBeCloseTo(136.9, 9)
		expect(cut.hole.w).toBeCloseTo(32, 9)
		expect(cut.hole.h).toBeCloseTo(26.2, 9)
		// The outer rectangle holds the route grown by the reach of the heads and the stroke.
		expect(cut.outer.x).toBeLessThanOrEqual(260 - 12)
		expect(cut.outer.y).toBeLessThanOrEqual(150 - 12)
		expect(cut.outer.x + cut.outer.w).toBeGreaterThanOrEqual(400 + 12)
		expect(cut.outer.y + cut.outer.h).toBeGreaterThanOrEqual(150 + 12)
	})

	it('A connector with no label is drawn whole', () => {
		expect(labelCut({ x: 330, y: 150 }, null, { x: 260, y: 150, w: 140, h: 0 }, 12)).toBeNull()
	})
})

describe('The label of a connector wraps at 200 units', () => {
	it('A short label is one line narrower than its maximum width', () => {
		expect(labelWidth([24.5])).toBe(24.5)
		expect(labelWidth([120, 180, 90])).toBe(180)
		// Never wider than the maximum width of the kind.
		expect(labelWidth([120, 230])).toBe(200)
		expect(labelWidth([])).toBe(0)
	})
})

/** Spec `connectors` (change `edit-bezier-connectors`, design D2): the drawing of an edited curve. */
describe('An edited curve is the line of the connector everywhere', () => {
	it('An edited curve is drawn as one cubic segment per pair of knots', () => {
		const route: [number, number][] = [
			[260, 150],
			[310, 150],
			[315, 190],
			[320, 230],
			[325, 270],
			[330, 310],
			[380, 310],
		]
		expect(connectorPath(route, { x: 0, y: 0 }, 'curve')).toBe(
			'M 260 150 C 310 150 315 190 320 230 C 325 270 330 310 380 310',
		)
		expect(
			connectorPath(
				[
					[260, 150],
					[360, 150],
					[280, 310],
					[380, 310],
				],
				{ x: 0, y: 0 },
				'curve',
			),
		).toBe('M 260 150 C 360 150 280 310 380 310')
	})
})
