import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Shape, ShapeDef } from '../../core-pkg/board'
import init, { Board } from '../../core-pkg/board'
import { shapeStyleValues } from './style-session'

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
