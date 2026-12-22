import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ShapeDef } from '../../core-pkg/board'
import init, { Board } from '../../core-pkg/board'
import { freeShapeAttributes, polygonPoints } from './shapes'

let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

const kind = (key: string): ShapeDef => {
	const def = kinds.find((d) => d.key === key)
	if (!def) throw new Error(`no definition ${key}`)
	return def
}

describe('The four free shapes are four kinds of one table', () => {
	it('The diamond has its vertices on the middles of its sides', () => {
		expect(polygonPoints('diamond', 140, 100)).toEqual([
			{ x: 70, y: 0 },
			{ x: 140, y: 50 },
			{ x: 70, y: 100 },
			{ x: 0, y: 50 },
		])
	})

	it('The triangle points up', () => {
		expect(polygonPoints('triangle', 120, 104)).toEqual([
			{ x: 60, y: 0 },
			{ x: 120, y: 104 },
			{ x: 0, y: 104 },
		])
	})
})

describe('A free shape is drawn black on white by default', () => {
	it('A new free shape is black on white and solid', () => {
		const attrs = freeShapeAttributes(kind('shapeRect'), undefined, {}, 160, 100)
		expect(attrs).toMatchObject({
			stroke: '#000000',
			fill: '#ffffff',
			'stroke-width': 3,
			rx: 4,
			ry: 4,
		})
		expect(attrs['stroke-dasharray']).toBeUndefined()
	})

	it('A style read from a file is drawn', () => {
		const attrs = freeShapeAttributes(
			kind('shapeRect'),
			'#d6edfe',
			{ stroke: '#bf3a39', strokeWidth: 5, dash: 'dashed', radius: 12 },
			160,
			100,
		)
		expect(attrs).toMatchObject({
			stroke: '#bf3a39',
			fill: '#d6edfe',
			'stroke-width': 5,
			'stroke-dasharray': '50 30',
			rx: 12,
			ry: 12,
		})
	})

	it('The dotted style draws dots', () => {
		const attrs = freeShapeAttributes(kind('shapeOval'), undefined, { dash: 'dotted' }, 160, 100)
		expect(attrs['stroke-dasharray']).toBe('3 12')
		expect(attrs['stroke-linecap']).toBe('round')
		const dashed = freeShapeAttributes(kind('shapeOval'), undefined, { dash: 'dashed' }, 160, 100)
		expect(dashed['stroke-dasharray']).not.toBe(attrs['stroke-dasharray'])
	})

	it('A radius on another free shape is ignored', () => {
		for (const key of ['shapeOval', 'shapeDiamond', 'shapeTriangle']) {
			const attrs = freeShapeAttributes(kind(key), undefined, { radius: 12 }, 160, 100)
			expect(attrs.rx, key).toBeUndefined()
			expect(attrs.ry, key).toBeUndefined()
		}
	})

	it('The fill does not change the stroke', () => {
		const attrs = freeShapeAttributes(kind('shapeTriangle'), '#ffe2df', {}, 120, 104)
		expect(attrs).toMatchObject({ fill: '#ffe2df', stroke: '#000000' })
	})

	it('A shape with no fill has no inside', () => {
		const attrs = freeShapeAttributes(kind('shapeRect'), '#d6edfe', { noFill: true }, 160, 100)
		expect(attrs).toMatchObject({ fill: 'none', stroke: '#000000', 'stroke-width': 3 })
		const plain = freeShapeAttributes(kind('shapeOval'), undefined, { noFill: true }, 160, 100)
		expect(plain.fill).toBe('none')
	})

	it('The radius is capped at half of the smaller side', () => {
		const capped = freeShapeAttributes(kind('shapeRect'), undefined, { radius: 32 }, 40, 20)
		expect(capped).toMatchObject({ rx: 10, ry: 10 })
		const whole = freeShapeAttributes(kind('shapeRect'), undefined, { radius: 32 }, 160, 100)
		expect(whole).toMatchObject({ rx: 32, ry: 32 })
		const square = freeShapeAttributes(kind('shapeRect'), undefined, { radius: 0 }, 160, 100)
		expect(square.rx).toBeUndefined()
		expect(square.ry).toBeUndefined()
	})

	it('The outline of a free shape follows the zoom', () => {
		const attrs = freeShapeAttributes(kind('shapeRect'), undefined, {}, 160, 100)
		expect(attrs['vector-effect']).toBeUndefined()
	})
})

describe('Start is a ring with a fillable disc', () => {
	it('Fill affects only the disc of Start', () => {
		const definition = kind('shapeStart')
		expect(freeShapeAttributes(definition, undefined, {}, 64, 64).fill).toBe('#000000')
		expect(freeShapeAttributes(definition, '#d6edfe', {}, 64, 64).fill).toBe('#d6edfe')
		expect(freeShapeAttributes(definition, '#d6edfe', { noFill: true }, 64, 64).fill).toBe('none')
	})
})
