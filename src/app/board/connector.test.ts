import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ShapeDef } from '../../core-pkg/board'
import init, { Board } from '../../core-pkg/board'
import { connectorAttributes, connectorHeads, connectorPath } from './connector'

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
