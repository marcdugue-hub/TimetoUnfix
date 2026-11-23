import { describe, expect, it } from 'vitest'
import {
	frameBox,
	frameParts,
	givesNoFile,
	partsOfIds,
	type ScopeShape,
	selectionIds,
} from './scope'

const SELECTION = 'The Selection scope exports the selected elements'
const FRAME = 'The Frame scope exports the rectangle of a frame, clipped at its edge'
const EMPTY_PAGE = 'The Export dialog opened on an empty page exports the other pages'

/** A Base B holding a Crew C holding an avatar A, a Post-it P, and a frame F. */
const SHAPES: ScopeShape[] = [
	{ id: 'F', frame: true },
	{ id: 'B', frame: false },
	{ id: 'C', parent: 'B', frame: false },
	{ id: 'A', parent: 'C', frame: false },
	{ id: 'P', frame: false },
]

const part = (id: string, x: number, y: number, w: number, h: number, shadow = false) => ({
	id,
	rect: { x, y, w, h },
	shadow,
})

describe(SELECTION, () => {
	it('The ids of a selection hold the members at every depth and no frame', () => {
		expect([...selectionIds(['B', 'F'], SHAPES)].sort()).toEqual(['A', 'B', 'C'])
		expect([...selectionIds(['C'], SHAPES)].sort()).toEqual(['A', 'C'])
		expect([...selectionIds(['F'], SHAPES)]).toEqual([])
	})

	it('A shape inside the box that is not selected is not kept', () => {
		const parts = [
			part('B', 0, 0, 400, 400),
			part('P', 100, 100, 50, 50),
			part('C', 20, 20, 300, 44),
		]
		const ids = selectionIds(['B'], SHAPES)
		expect(partsOfIds(parts, ids).map((p) => p.id)).toEqual(['B', 'C'])
	})
})

describe(FRAME, () => {
	const frame = { x: 0, y: 0, w: 1280, h: 720 }

	it('The parts that meet the rectangle are kept', () => {
		const parts = [
			part('in', 100, 100, 200, 200),
			part('across', 1200, 600, 300, 300),
			part('edge', -50, 300, 60, 40),
		]
		expect(frameParts(parts, frame).map((p) => p.id)).toEqual(['in', 'across', 'edge'])
	})

	it('A part wholly outside is dropped', () => {
		const parts = [part('in', 100, 100, 200, 200), part('out', 1400, 100, 200, 200)]
		expect(frameParts(parts, frame).map((p) => p.id)).toEqual(['in'])
	})

	it('The box is the rectangle with no margin', () => {
		expect(frameBox(frame)).toEqual(frame)
		expect(frameBox({ x: -40, y: 25, w: 960, h: 720 })).toEqual({ x: -40, y: 25, w: 960, h: 720 })
	})
})

describe(EMPTY_PAGE, () => {
	const FORMATS = ['svg', 'png', 'pdf'] as const

	it('The whole drawing of an empty page gives no file, in every format', () => {
		for (const format of FORMATS) {
			expect(givesNoFile({ box: null, scope: 'page', allPages: false, format })).toBe(true)
		}
	})

	it('All pages checked gives the files of the other pages', () => {
		expect(givesNoFile({ box: null, scope: 'page', allPages: true, format: 'svg' })).toBe(false)
		expect(givesNoFile({ box: null, scope: 'page', allPages: true, format: 'png' })).toBe(false)
		// A PDF never exports every page (change `presentation-pdf`, D6): the checkbox does not count.
		expect(givesNoFile({ box: null, scope: 'page', allPages: true, format: 'pdf' })).toBe(true)
	})

	it('The Frame and Presentation scopes give a file', () => {
		for (const format of FORMATS) {
			expect(givesNoFile({ box: null, scope: 'frame', allPages: false, format })).toBe(false)
		}
		expect(givesNoFile({ box: null, scope: 'presentation', allPages: false, format: 'pdf' })).toBe(
			false,
		)
	})

	it('A page with a box gives a file', () => {
		for (const format of FORMATS) {
			for (const allPages of [false, true]) {
				const box = { w: 300, h: 44 }
				expect(givesNoFile({ box, scope: 'page', allPages, format })).toBe(false)
			}
		}
	})
})
