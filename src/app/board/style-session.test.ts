import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Shape, ShapeDef } from '../../core-pkg/board'
import init, { Board } from '../../core-pkg/board'
import { connectorStyleValues, shapeStyleValues } from './style-session'

let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

function free(id: string, kind: string, style: Partial<Shape> = {}): Shape {
	return { id, kind, x: 0, y: 0, w: 160, h: 100, ...style } as Shape
}

describe('Selecting free shapes shows the shape style bar', () => {
	it('The radius slider shows only with a rectangle', () => {
		expect(shapeStyleValues([free('O', 'shapeOval')], kinds).radius).toBeUndefined()
		expect(
			shapeStyleValues([free('O', 'shapeOval', { radius: 9 }), free('D', 'shapeDiamond')], kinds)
				.radius,
		).toBeUndefined()
		expect(shapeStyleValues([free('O', 'shapeOval'), free('R', 'shapeRect')], kinds).radius).toBe(4)
		expect(
			shapeStyleValues(
				[free('R', 'shapeRect', { radius: 20 }), free('S', 'shapeRect', { radius: 0 })],
				kinds,
			).radius,
		).toBe(20)
	})
})

describe('The style bar applies to every free shape of the selection', () => {
	it('Mixed values press no entry', () => {
		const same = shapeStyleValues([free('O', 'shapeOval'), free('T', 'shapeTriangle')], kinds)
		expect(same).toMatchObject({
			stroke: '#000000',
			fill: '#ffffff',
			noFill: false,
			width: 3,
			dash: 'solid',
			strokeShown: '#000000',
			fillShown: '#ffffff',
		})
		const mixed = shapeStyleValues(
			[
				free('O', 'shapeOval', {
					strokeWidth: 1.5,
					stroke: '#bf3a39',
					fill: '#d6edfe',
					noFill: true,
				}),
				free('T', 'shapeTriangle', { strokeWidth: 5, dash: 'dotted', noFill: true }),
			],
			kinds,
		)
		expect(mixed).toMatchObject({
			stroke: 'mixed',
			fill: 'mixed',
			noFill: true,
			width: 'mixed',
			dash: 'mixed',
			strokeShown: '#bf3a39',
			fillShown: '#d6edfe',
		})
		const one = shapeStyleValues(
			[free('O', 'shapeOval', { noFill: true }), free('T', 'shapeTriangle')],
			kinds,
		)
		expect(one.noFill).toBe(false)
	})
})

/** A connector with two free ends and the fields given (change `connector-style`). */
function line(id: string, style: Partial<Shape> = {}, heads: Record<string, string> = {}): Shape {
	return {
		id,
		kind: 'connector',
		x: 0,
		y: 0,
		w: 200,
		h: 0,
		connector: {
			from: { x: 0, y: 0 },
			to: { x: 200, y: 0 },
			route: 'elbow',
			points: [
				[0, 0],
				[200, 0],
			],
			...heads,
		},
		...style,
	} as Shape
}

describe('Selecting connectors shows the connector style bar', () => {
	it('The style bar marks the defaults of a new connector', () => {
		expect(connectorStyleValues([line('k')], kinds)).toEqual({
			stroke: '#000000',
			dash: 'solid',
			startHead: 'none',
			endHead: 'arrow',
			route: 'elbow',
			strokeShown: '#000000',
		})
	})
})

describe('The connector style bar applies to every connector of the selection', () => {
	it('Mixed heads press no entry', () => {
		const values = connectorStyleValues(
			[
				line('a', { stroke: '#bf3a39' }, { endHead: 'triangle', startHead: 'circle' }),
				line(
					'b',
					{ stroke: '#0470a5', dash: 'dotted' },
					{ endHead: 'circle', startHead: 'circle' },
				),
			],
			kinds,
		)
		expect(values).toEqual({
			stroke: 'mixed',
			dash: 'mixed',
			startHead: 'circle',
			endHead: 'mixed',
			route: 'elbow',
			strokeShown: '#bf3a39',
		})
		const routes = connectorStyleValues(
			[line('a', {}, { route: 'curve' }), line('b', {}, { route: 'straight' })],
			kinds,
		)
		expect(routes.route).toBe('mixed')
	})
})

describe('The stroke and the fill of a free shape can be document colors', () => {
	it('Mixed references press no document swatch', () => {
		const ref = (stroke: number | undefined, fill?: number): Partial<Shape> => ({
			colorRefs: { stroke, fill },
		})
		const same = shapeStyleValues(
			[free('O', 'shapeOval', ref(2, 1)), free('T', 'shapeTriangle', ref(2, 1))],
			kinds,
		)
		expect(same.strokeSlot).toBe(2)
		expect(same.fillSlot).toBe(1)
		const mixed = shapeStyleValues(
			[free('O', 'shapeOval', ref(1)), free('T', 'shapeTriangle', ref(2))],
			kinds,
		)
		expect(mixed.strokeSlot).toBeUndefined()
		const partly = shapeStyleValues(
			[free('O', 'shapeOval', ref(2)), free('T', 'shapeTriangle')],
			kinds,
		)
		expect(partly.strokeSlot).toBeUndefined()
		expect(partly.fillSlot).toBeUndefined()
		// The same marking for the line of the connectors.
		expect(connectorStyleValues([line('a', ref(3)), line('b', ref(3))], kinds).lineSlot).toBe(3)
		expect(
			connectorStyleValues([line('a', ref(3)), line('b', ref(4))], kinds).lineSlot,
		).toBeUndefined()
		expect(connectorStyleValues([line('a', ref(3)), line('b')], kinds).lineSlot).toBeUndefined()
	})
})

describe('Start is a ring with a fillable disc', () => {
	it('Fill affects only the disc of Start', () => {
		const start = free('S', 'shapeStart')
		const other = free('P', 'shapeSubprocess')
		expect(shapeStyleValues([start], kinds)).toMatchObject({
			fill: '#000000',
			fillShown: '#000000',
		})
		expect(shapeStyleValues([start, other], kinds)).toMatchObject({
			fill: 'mixed',
			fillShown: '#000000',
			radius: 4,
		})
	})
})
