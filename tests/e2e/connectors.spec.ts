import { expect, type Page, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import {
	type Anchor,
	AUTO_ROUTE,
	armTool,
	attachmentOf,
	bar,
	base,
	buildTtufx,
	click,
	connectionHandlePoints,
	connector,
	connectorIds,
	curveAB,
	drag,
	drawFrom,
	ELBOW_AB,
	editingId,
	elbowAB,
	exportAs,
	freeText,
	type HeadWord,
	isMac,
	openEditor,
	openFile,
	paged,
	pointSet,
	postIt,
	readCamera,
	readConnectionHandles,
	readGuides,
	readHead,
	readHistory,
	readRoute,
	readShape,
	readShapes,
	readTtufx,
	rect,
	redo,
	release,
	rotateTo,
	SPEC_PATH,
	saveFile,
	seed,
	selectAllShortcut,
	selectedIds,
	setCamera,
	svgQuery,
	svgText,
	switchPage,
	toScreen,
	undo,
} from './helpers'

type P = [number, number]

/** The route of the connector `id` equals `expected`, within a hundredth. */
async function expectRoute(page: Page, id: string, expected: P[]): Promise<void> {
	const route = await readRoute(page, id)
	expect(route.map((p) => [round(p.x), round(p.y)])).toEqual(expected)
}

const round = (v: number) => Math.round(v * 100) / 100

/** Both ends of the connector `id`, as the core holds them. */
async function endsOf(page: Page, id: string) {
	const s = (await readShape(page, id)) as {
		connector?: {
			from: { x: number; y: number; shape?: string }
			to: { x: number; y: number; shape?: string }
		}
	}
	if (!s.connector) throw new Error(`not a connector: ${id}`)
	return s.connector
}

/** A document with the guides and the non-overlap rule off, the magnet off (the default). */
function free(shapes: Document['shapes']): Document {
	return { shapes, settings: { nonOverlap: false, guides: false } } as Document
}

/** Rectangles A at (100, 100) and B at `b`, joined from the right anchor of A to `to` of B. */
function joined(
	b: P,
	to: 'top' | 'right' | 'bottom' | 'left' = 'left',
	route: 'elbow' | 'straight' = 'elbow',
): Document {
	return free([
		rect('A', 100, 100),
		rect('B', b[0], b[1]),
		connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: to }, route),
	])
}

/** True when the segment from `a` to `b` is horizontal or vertical. */
const orthogonal = (a: { x: number; y: number }, b: { x: number; y: number }) =>
	Math.abs(a.x - b.x) < 1e-6 || Math.abs(a.y - b.y) < 1e-6

const Z: P[] = [
	[260, 150],
	[330, 150],
	[330, 350],
	[400, 350],
]

/** The line of the connector `id` as the board draws it. */
const line = (page: Page, id: string) => page.locator(`[data-shape-id="${id}"] [data-part="line"]`)

/** The point where the connector `id` starts, as the core holds it. */
async function startOf(page: Page, id: string): Promise<{ x: number; y: number }> {
	const s = (await readShape(page, id)) as { connector?: { from: { x: number; y: number } } }
	if (!s.connector) throw new Error(`not a connector: ${id}`)
	return { x: s.connector.from.x, y: s.connector.from.y }
}

/** Four connectors from the four anchors of `shape` to free points far away. */
function fromEachAnchor(shape: string) {
	return (['top', 'right', 'bottom', 'left'] as const).map((anchor, i) =>
		connector(`k${i}`, { shape, anchor }, { x: 900 + 40 * i, y: 600 }),
	)
}

async function expectStarts(page: Page, expected: [number, number][]): Promise<void> {
	for (const [i, [x, y]] of expected.entries()) {
		const p = await startOf(page, `k${i}`)
		expect(p.x, `k${i}`).toBeCloseTo(x, 2)
		expect(p.y, `k${i}`).toBeCloseTo(y, 2)
	}
}

/**
 * Spec `connectors` (change `connectors-model`): the connector kind, its ends and anchors, its two
 * routes, its look, how it follows its elements and how it moves. There is no gesture to draw one
 * yet: the tests seed a document (`connector()` of `helpers/fixtures.ts`) or open a file.
 */

test.describe('The connector is a free element of the table', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The table holds the connector', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const d = kinds.find((x) => x.key === 'connector')
		expect(d).toBeDefined()
		expect(d?.inPalette).toBe(false)
		expect(d?.layer).toBe(100)
		expect(d?.role).toMatchObject({ contained: false, contains: false, hit: 'line' })
		expect(d?.style.shadow).toBe(false)
		expect(d?.rotatable).toBe(false)
		expect(d?.resize).toBeUndefined()
		// Spec `connectors` changed by `connector-label` (design D1): the connector carries a
		// label placed on its line.
		expect(d?.text).toMatchObject({
			minFont: 14,
			maxFont: 14,
			lineHeight: 1.3,
			align: 'center',
			color: '#000000',
			placement: { type: 'onLine', maxWidth: 200 },
			shortToolbar: true,
		})
		expect(d?.text?.verticalAlign).toBeUndefined()
		expect(d?.legendHeading).toBeUndefined()
	})

	test('The connectable kinds are marked in the table', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const connectable = (key: string) => kinds.find((d) => d.key === key)?.connectable
		for (const d of kinds.filter((x) =>
			['base', 'turf', 'crew', 'forum', 'shape'].includes(x.family),
		)) {
			expect(d.connectable, d.key).toBe(true)
		}
		for (const key of ['image', 'postIt', 'text', 'card', 'shapeStart', 'shapeSubprocess'])
			expect(connectable(key), key).toBe(true)
		for (const d of kinds.filter((x) => ['person', 'annotation', 'teaming'].includes(x.family))) {
			expect(d.connectable, d.key).toBe(false)
		}
		for (const key of ['legend', 'connector']) expect(connectable(key), key).toBe(false)
	})

	test('The palette offers no connector', async ({ page }) => {
		await expect(page.getByTestId('palette')).toBeVisible()
		await expect(page.getByTestId('palette-connector')).toHaveCount(0)
		const tiles = await page
			.getByTestId('palette')
			.locator('button[data-testid^="palette-"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
		expect(tiles.some((t) => t.includes('connector'))).toBe(false)
	})
})

test.describe('A connector is drawn black, 2 wide and solid by default', () => {
	test('A new connector is black, 2 wide and solid', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })] })
		const path = line(page, 'k')
		await expect(path).toHaveCount(1)
		await expect(path).toHaveAttribute('stroke', '#000000')
		await expect(path).toHaveAttribute('stroke-width', '2')
		await expect(path).toHaveAttribute('fill', 'none')
		expect(await path.getAttribute('stroke-dasharray')).toBeNull()
		expect(await path.getAttribute('marker-start')).toBeNull()
		expect(await path.getAttribute('marker-end')).toBeNull()
		// The line passes through the points of the route, from the box of the route.
		await expect(path).toHaveAttribute('d', 'M 0 0 L 200 0 L 200 100')
		// The default heads (spec changed by `connector-style`, design D9): no head at the start, an
		// open arrow at the end.
		await expect(page.locator('[data-shape-id="k"] [data-part="head-end"]')).toHaveCount(1)
		expect(await readHead(page, 'k', 'start')).toBeNull()
		expect(await readHead(page, 'k', 'end')).toMatchObject({ kind: 'arrow', fill: 'none' })
	})

	test('A style read from a file is drawn on a connector', async ({ page }) => {
		await openEditor(page)
		const k = {
			...connector('k', { x: 300, y: 300 }, { x: 500, y: 400 }),
			stroke: '#bf3a39',
			strokeWidth: 4,
			dash: 'dashed' as const,
		}
		const opened = await openFile(page, buildTtufx({ document: { shapes: [k] } }))
		const path = line(opened, 'k')
		await expect(path).toHaveAttribute('stroke', '#bf3a39')
		await expect(path).toHaveAttribute('stroke-width', '4')
		await expect(path).toHaveAttribute('stroke-dasharray', '40 24')
	})

	test('A connector saved before the heads gets an open arrow at its end', async ({ page }) => {
		await openEditor(page)
		const k = connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })
		const opened = await openFile(page, buildTtufx({ document: { shapes: [k] } }))
		await expect(opened.locator('[data-shape-id="k"] [data-part="head-end"]')).toHaveCount(1)
		expect(await readHead(opened, 'k', 'start')).toBeNull()
		expect((await readHead(opened, 'k', 'end'))?.kind).toBe('arrow')
		expect(await opened.title()).toBe('TimeToUnfix')
		expect(await readHistory(opened)).toMatchObject({ undo: 0, redo: 0 })
		const saved = readTtufx((await saveFile(opened)).bytes)
		const shapes = (saved.document as unknown as { shapes: Record<string, unknown>[] }).shapes
		const written = shapes.find((s) => s.id === 'k') as { connector: Record<string, unknown> }
		expect(written.connector).not.toHaveProperty('startHead')
		expect(written.connector).not.toHaveProperty('endHead')
	})
})

test.describe('An arrowhead follows the line and its width', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	/** A and B at (100, 100) and (400, 100), joined from the right of A to the left of B. */
	const facing = (heads: { startHead?: HeadWord; endHead?: HeadWord } = {}) =>
		free([
			rect('A', 100, 100),
			rect('B', 400, 100),
			connector(
				'k',
				{ shape: 'A', anchor: 'right' },
				{ shape: 'B', anchor: 'left' },
				'elbow',
				heads,
			),
		])

	test('An open arrow points along the last segment', async ({ page }) => {
		await seed(page, facing())
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 150],
		])
		const end = await readHead(page, 'k', 'end')
		expect(end?.kind).toBe('arrow')
		expect(end?.tag).toBe('path')
		expect(end?.fill).toBe('none')
		// Two strokes from the tip (400, 150) to (390, 145) and (390, 155).
		expect(pointSet(end?.points ?? [])).toEqual([
			[390, 145],
			[390, 155],
			[400, 150],
		])
		expect(end?.points[1]).toEqual([400, 150])
		expect(end?.linecap).toBe('round')
		expect(end?.linejoin).toBe('round')
		expect(await readHead(page, 'k', 'start')).toBeNull()
	})

	test('A start head points away from the line', async ({ page }) => {
		await seed(page, facing({ startHead: 'triangle' }))
		const start = await readHead(page, 'k', 'start')
		expect(start?.kind).toBe('triangle')
		expect(start?.fill).toBe('#000000')
		expect(pointSet(start?.points ?? [])).toEqual([
			[260, 150],
			[270, 145],
			[270, 155],
		])
	})

	test('A head follows the turn of the route', async ({ page }) => {
		await seed(page, joined([400, 300], 'top'))
		await expectRoute(page, 'k', [
			[260, 150],
			[480, 150],
			[480, 300],
		])
		const end = await readHead(page, 'k', 'end')
		expect(pointSet(end?.points ?? [])).toEqual([
			[475, 290],
			[480, 300],
			[485, 290],
		])
	})

	test('A head scales with the width of the line', async ({ page }) => {
		const doc = facing()
		const k = doc.shapes.find((s) => s.id === 'k')
		if (k) k.strokeWidth = 4
		const opened = await openFile(page, buildTtufx({ document: doc }))
		const end = await readHead(opened, 'k', 'end')
		expect(end?.strokeWidth).toBe(4)
		expect(pointSet(end?.points ?? [])).toEqual([
			[380, 140],
			[380, 160],
			[400, 150],
		])
	})

	test('The circle and the diamond sit on the end point', async ({ page }) => {
		await seed(page, facing({ endHead: 'circle' }))
		const circle = await readHead(page, 'k', 'end')
		expect(circle?.kind).toBe('circle')
		expect(circle?.tag).toBe('circle')
		expect(circle?.points).toEqual([[396, 150]])
		expect(circle?.r).toBe(4)
		await seed(page, facing({ endHead: 'diamond' }))
		const diamond = await readHead(page, 'k', 'end')
		expect(diamond?.kind).toBe('diamond')
		expect(diamond?.points).toEqual([
			[400, 150],
			[394, 145],
			[388, 150],
			[394, 155],
		])
	})

	test('A head is not part of the hit band', async ({ page }) => {
		await seed(page, facing({ endHead: 'triangle' }))
		await expect(page.locator('[data-shape-id="k"] [data-part="head-end"]')).toHaveCount(1)
		await setCamera(page, { x: 300, y: 100, zoom: 4 })
		// Inside the triangle, 4 document units (16 screen pixels) from the line.
		await click(page, { x: 391, y: 154 })
		expect(await selectedIds(page)).toEqual([])
	})
})

test.describe('Each end of a connector is free or attached at an anchor', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A connector may have two free ends', async ({ page }) => {
		await seed(page, { shapes: [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })] })
		// Drawn between its two points: the line starts at the corner of its box, which is the box
		// of the route from (300, 300) to (500, 400).
		await expect(line(page, 'k')).toHaveAttribute('d', 'M 0 0 L 200 0 L 200 100')
		const k = await readShape(page, 'k')
		expect([k.x, k.y, k.w, k.h]).toEqual([300, 300, 200, 100])
		await click(page, { x: 500, y: 350 })
		expect(await selectedIds(page)).toEqual(['k'])
	})

	test('The anchors are the middles of the sides of the box', async ({ page }) => {
		await seed(page, { shapes: [rect('R', 100, 100), ...fromEachAnchor('R')] })
		await expectStarts(page, [
			[180, 100],
			[260, 150],
			[180, 200],
			[100, 150],
		])
	})

	test('The anchors turn with the shape', async ({ page }) => {
		// The rectangle of 160 by 100 at (100, 100) turned by 90 about its centre (180, 150): the
		// document holds the turned origin (230, 70), about which the box turns.
		await seed(page, {
			shapes: [{ ...rect('R', 230, 70), angle: 90 }, ...fromEachAnchor('R').slice(0, 2)],
		})
		await expectStarts(page, [
			[230, 150],
			[180, 230],
		])
	})

	test('The anchors of a diamond are its vertices', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'D', kind: 'shapeDiamond', x: 100, y: 100, w: 140, h: 100 },
				...fromEachAnchor('D'),
			],
		})
		await expectStarts(page, [
			[170, 100],
			[240, 150],
			[170, 200],
			[100, 150],
		])
	})

	test('The anchors of a triangle are on its outline', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'T', kind: 'shapeTriangle', x: 100, y: 100, w: 120, h: 104 },
				...fromEachAnchor('T'),
			],
		})
		// Top, right, bottom, left: the apex, the middle of the right side, the middle of the base,
		// the middle of the left side.
		await expectStarts(page, [
			[160, 100],
			[190, 152],
			[160, 204],
			[130, 152],
		])
	})
})

test.describe('The connector is a free element of the table', () => {
	test('A connector is never contained', async ({ page }) => {
		await openEditor(page)
		await seed(
			page,
			free([base('B', 100, 100, 600, 400), connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })]),
		)
		await drag(page, { x: 150, y: 300 }, { x: 250, y: 300 })
		expect((await readShape(page, 'B')).x).toBe(200)
		expect((await readShape(page, 'k')).parent ?? null).toBeNull()
		const ends = await endsOf(page, 'k')
		expect([ends.from.x, ends.from.y, ends.to.x, ends.to.y]).toEqual([300, 300, 500, 400])
		await expectRoute(page, 'k', [
			[300, 300],
			[500, 300],
			[500, 400],
		])
	})
})

test.describe('Each end of a connector is free or attached at an anchor', () => {
	test('A connector stays attached to a Base drawn as a marker', async ({ page }) => {
		await openEditor(page)
		await seed(
			page,
			free([
				base('B', 100, 100, 416, 400),
				connector('k', { shape: 'B', anchor: 'right' }, { x: 900, y: 300 }),
			]),
		)
		await click(page, { x: 300, y: 450 })
		expect(await selectedIds(page)).toEqual(['B'])
		await page.getByTestId('base-marker').click()
		expect(await readShape(page, 'B')).toMatchObject({ x: 276, y: 268, w: 64, h: 64 })
		expect((await endsOf(page, 'k')).from).toMatchObject({ x: 340, y: 300, shape: 'B' })
		await undo(page)
		expect((await endsOf(page, 'k')).from).toMatchObject({ x: 516, y: 300, shape: 'B' })
	})
})

test.describe('The elbow route is orthogonal and meets in the middle', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Two aligned facing anchors give one segment', async ({ page }) => {
		await seed(page, joined([400, 100]))
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 150],
		])
	})

	test('Two facing anchors give a Z that turns in the middle', async ({ page }) => {
		await seed(page, joined([400, 300]))
		await expectRoute(page, 'k', Z)
	})

	test('A bottom anchor and a top anchor give a vertical Z', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				rect('B', 400, 300),
				connector('k', { shape: 'A', anchor: 'bottom' }, { shape: 'B', anchor: 'top' }),
			]),
		)
		await expectRoute(page, 'k', [
			[180, 200],
			[180, 250],
			[480, 250],
			[480, 300],
		])
	})

	test('Two perpendicular anchors give an L', async ({ page }) => {
		await seed(page, joined([400, 300], 'top'))
		await expectRoute(page, 'k', [
			[260, 150],
			[480, 150],
			[480, 300],
		])
	})

	test('Two anchors on the same side give a U', async ({ page }) => {
		await seed(page, joined([400, 300], 'right'))
		await expectRoute(page, 'k', [
			[260, 150],
			[580, 150],
			[580, 350],
			[560, 350],
		])
	})

	test('Two anchors turned away from each other give an S', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 400, 100),
				rect('B', 100, 300),
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			]),
		)
		await expectRoute(page, 'k', [
			[560, 150],
			[580, 150],
			[580, 250],
			[80, 250],
			[80, 350],
			[100, 350],
		])
	})

	test('Two free ends give an L', async ({ page }) => {
		await seed(page, free([connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })]))
		await expectRoute(page, 'k', [
			[300, 300],
			[500, 300],
			[500, 400],
		])
	})

	test('An attached end and a free end', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				connector('k', { shape: 'A', anchor: 'right' }, { x: 400, y: 350 }),
			]),
		)
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 150],
			[400, 350],
		])
	})

	test('Every pair of sides gives a route that keeps the rules', async ({ page }) => {
		// A reduced sweep: the sixteen pairs of anchors for four placements of the second rectangle
		// (above, below, left and right of the first), in one document.
		const anchors = ['top', 'right', 'bottom', 'left'] as const
		const placements: P[] = [
			[0, -1],
			[0, 1],
			[-1, 0],
			[1, 0],
		]
		const shapes: Document['shapes'] = []
		const cases: { id: string; a: P; b: P }[] = []
		for (const [i, [dx, dy]] of placements.entries()) {
			const a: P = [400 + 2000 * i, 400]
			const b: P = [a[0] + dx * 310, a[1] + dy * 250]
			shapes.push(rect(`A${i}`, a[0], a[1]), rect(`B${i}`, b[0], b[1]))
			for (const from of anchors) {
				for (const to of anchors) {
					const id = `k${i}-${from}-${to}`
					shapes.push(
						connector(id, { shape: `A${i}`, anchor: from }, { shape: `B${i}`, anchor: to }),
					)
					cases.push({ id, a, b })
				}
			}
		}
		await seed(page, free(shapes))
		const inside = (p: { x: number; y: number }, r: P) =>
			p.x > r[0] + 0.5 && p.x < r[0] + 159.5 && p.y > r[1] + 0.5 && p.y < r[1] + 99.5
		for (const { id, a, b } of cases) {
			const route = await readRoute(page, id)
			expect(route.length, id).toBeGreaterThanOrEqual(2)
			for (let i = 1; i < route.length; i++) {
				const p = route[i - 1]
				const q = route[i]
				if (!p || !q) continue
				expect(orthogonal(p, q), id).toBe(true)
				for (let t = 0.05; t < 1; t += 0.05) {
					const m = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }
					expect(inside(m, a) || inside(m, b), `${id} crosses a rectangle`).toBe(false)
				}
			}
			for (let i = 2; i < route.length; i++) {
				const [p, q, r] = [route[i - 2], route[i - 1], route[i]]
				if (!p || !q || !r) continue
				// No reversal and no point in the middle of a straight run: the direction turns.
				const d1 = [Math.sign(q.x - p.x), Math.sign(q.y - p.y)]
				const d2 = [Math.sign(r.x - q.x), Math.sign(r.y - q.y)]
				expect(d1[0] === -(d2[0] ?? 0) && d1[1] === -(d2[1] ?? 0), `${id} reverses`).toBe(false)
				expect(d1[0] === d2[0] && d1[1] === d2[1], `${id} collinear`).toBe(false)
			}
		}
		// The same document seeded again gives the same routes.
		const first = await Promise.all(cases.map((c) => readRoute(page, c.id)))
		await seed(page, free(shapes))
		const second = await Promise.all(cases.map((c) => readRoute(page, c.id)))
		expect(second).toEqual(first)
	})

	test('A turned shape is left along the nearest axis', async ({ page }) => {
		// The rectangle of 160 by 100 at (100, 100) turned by 30 about its centre (180, 150).
		const t = (30 * Math.PI) / 180
		const origin = {
			x: 180 - (80 * Math.cos(t) - 50 * Math.sin(t)),
			y: 150 - (80 * Math.sin(t) + 50 * Math.cos(t)),
		}
		await seed(
			page,
			free([
				{ ...rect('A', origin.x, origin.y), angle: 30 },
				connector('k', { shape: 'A', anchor: 'top' }, { x: 600, y: 100 }),
			]),
		)
		const route = await readRoute(page, 'k')
		const [p, q] = route
		// The turned top anchor: the centre plus (0, -50) turned by 30.
		expect(p?.x).toBeCloseTo(180 + 50 * Math.sin(t), 2)
		expect(p?.y).toBeCloseTo(150 - 50 * Math.cos(t), 2)
		expect(q?.x).toBeCloseTo(p?.x ?? 0, 6)
		expect(q?.y ?? 0).toBeLessThan(p?.y ?? 0)
		for (let i = 1; i < route.length; i++) {
			const [a, b] = [route[i - 1], route[i]]
			if (a && b) expect(orthogonal(a, b)).toBe(true)
		}
	})

	test('Overlapping shapes still give an orthogonal route', async ({ page }) => {
		await seed(page, joined([180, 150]))
		const route = await readRoute(page, 'k')
		for (let i = 1; i < route.length; i++) {
			const [a, b] = [route[i - 1], route[i]]
			if (a && b) expect(orthogonal(a, b)).toBe(true)
		}
		const [first, second] = route
		const [last, before] = [route[route.length - 1], route[route.length - 2]]
		expect([first?.x, first?.y]).toEqual([260, 150])
		expect(second?.x ?? 0).toBeGreaterThan(260)
		expect([last?.x, last?.y]).toEqual([180, 200])
		expect(before?.x ?? 0).toBeLessThan(180)
		await seed(page, joined([180, 150]))
		expect(await readRoute(page, 'k')).toEqual(route)
	})

	test('The route makes no detour around another shape', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				rect('B', 500, 100),
				bar('C', undefined, 330, 128, 100, 44),
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			]),
		)
		await expectRoute(page, 'k', [
			[260, 150],
			[500, 150],
		])
	})
})

test.describe('The straight route is one segment', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A straight connector is one segment', async ({ page }) => {
		await seed(page, joined([400, 300], 'left', 'straight'))
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 350],
		])
	})

	test('A straight connector follows a moved element', async ({ page }) => {
		await seed(page, joined([400, 300], 'left', 'straight'))
		await drag(page, { x: 480, y: 350 }, { x: 480, y: 450 })
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 450],
		])
	})
})

test.describe('A connector follows its elements live', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	const DOWN: P[] = [
		[260, 150],
		[330, 150],
		[330, 250],
		[400, 250],
	]

	test('A connector follows a dragged element during the drag', async ({ page }) => {
		await seed(page, joined([400, 100]))
		await drag(page, { x: 480, y: 150 }, { x: 480, y: 250 }, { release: false })
		await expectRoute(page, 'k', DOWN)
		// The board draws the line of the route already, before the release.
		await expect(page.locator('[data-shape-id="k"] [data-part="line"]')).toHaveAttribute(
			'd',
			'M 0 0 L 70 0 L 70 100 L 140 100',
		)
		await page.mouse.up()
		await expectRoute(page, 'k', DOWN)
	})

	test('A connector follows a resize', async ({ page }) => {
		await seed(page, joined([400, 100]))
		await click(page, { x: 180, y: 150 })
		await drag(page, { x: 260, y: 150 }, { x: 300, y: 150 }, { release: false })
		await expectRoute(page, 'k', [
			[300, 150],
			[400, 150],
		])
		await page.mouse.up()
		expect((await readShape(page, 'A')).w).toBe(200)
		await expectRoute(page, 'k', [
			[300, 150],
			[400, 150],
		])
		await undo(page)
		expect((await readShape(page, 'A')).w).toBe(160)
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 150],
		])
	})

	test('A connector follows the arrow keys', async ({ page }) => {
		await seed(page, joined([400, 100]))
		await click(page, { x: 480, y: 150 })
		await page.keyboard.press('Shift+ArrowDown')
		expect((await endsOf(page, 'k')).to).toMatchObject({ x: 400, y: 160 })
		await undo(page)
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 150],
		])
	})

	test('The connectors between members follow their Base', async ({ page }) => {
		await seed(
			page,
			free([
				base('B', 100, 100, 600, 400),
				bar('C1', 'B', 200, 250, 100, 44),
				bar('C2', 'B', 450, 250, 100, 44),
				connector('k', { shape: 'C1', anchor: 'right' }, { shape: 'C2', anchor: 'left' }),
			]),
		)
		const before: P[] = [
			[300, 272],
			[450, 272],
		]
		await expectRoute(page, 'k', before)
		await drag(page, { x: 400, y: 450 }, { x: 500, y: 450 })
		expect((await readShape(page, 'B')).x).toBe(200)
		await expectRoute(
			page,
			'k',
			before.map(([x, y]) => [x + 100, y]),
		)
		expect((await readShape(page, 'k')).parent ?? null).toBeNull()
		await undo(page)
		expect((await readShape(page, 'B')).x).toBe(100)
		expect((await readShape(page, 'C1')).x).toBe(200)
		await expectRoute(page, 'k', before)
	})

	test('A free end stays where it is', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				connector('k', { shape: 'A', anchor: 'right' }, { x: 600, y: 400 }),
			]),
		)
		await drag(page, { x: 180, y: 150 }, { x: 180, y: 200 })
		const ends = await endsOf(page, 'k')
		expect([ends.from.x, ends.from.y]).toEqual([260, 200])
		expect([ends.to.x, ends.to.y]).toEqual([600, 400])
	})

	test('A connector follows a text that grows its shape', async ({ page }) => {
		await seed(
			page,
			free([
				freeText('T', 100, 100, { text: 'Plan' }),
				connector('k', { shape: 'T', anchor: 'bottom' }, { x: 600, y: 400 }),
			]),
		)
		const one = await readShape(page, 'T')
		expect((await endsOf(page, 'k')).from.y).toBeCloseTo(one.y + one.h, 6)
		await click(page, { x: 200, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
		await page.keyboard.press('Enter')
		await page.keyboard.press('End')
		await page.keyboard.press('Enter')
		await page.keyboard.type('deux')
		await page.keyboard.press('Enter')
		await page.keyboard.type('trois')
		await page.keyboard.press('Escape')
		const grown = await readShape(page, 'T')
		expect(grown.h).toBeGreaterThan(one.h * 2.5)
		const from = (await endsOf(page, 'k')).from
		expect(from.x).toBeCloseTo(grown.x + grown.w / 2, 6)
		expect(from.y).toBeCloseTo(grown.y + grown.h, 6)
	})
})

test.describe('Moving a connector moves its free ends only', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A connector with two free ends moves whole', async ({ page }) => {
		await seed(page, free([connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })]))
		await drag(page, { x: 400, y: 300 }, { x: 500, y: 300 })
		const ends = await endsOf(page, 'k')
		expect([ends.from.x, ends.from.y, ends.to.x, ends.to.y]).toEqual([400, 300, 600, 400])
		await expectRoute(page, 'k', [
			[400, 300],
			[600, 300],
			[600, 400],
		])
		await undo(page)
		await expectRoute(page, 'k', [
			[300, 300],
			[500, 300],
			[500, 400],
		])
	})

	test('A dragged connector keeps its attached end', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				connector('k', { shape: 'A', anchor: 'right' }, { x: 600, y: 400 }),
			]),
		)
		await drag(page, { x: 400, y: 150 }, { x: 400, y: 250 })
		const ends = await endsOf(page, 'k')
		expect(ends.from).toMatchObject({ x: 260, y: 150, shape: 'A' })
		expect([ends.to.x, ends.to.y]).toEqual([600, 500])
		expect((await readShape(page, 'A')).x).toBe(100)
		expect((await readShape(page, 'A')).y).toBe(100)
	})

	test('A connector attached at both ends does not move alone', async ({ page }) => {
		await seed(page, joined([400, 300]))
		const before = await Promise.all(['A', 'B', 'k'].map((id) => readShape(page, id)))
		const history = await readHistory(page)
		await drag(page, { x: 330, y: 250 }, { x: 430, y: 250 })
		expect(await Promise.all(['A', 'B', 'k'].map((id) => readShape(page, id)))).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})

	test('A connector moved with its two elements keeps them', async ({ page }) => {
		await seed(page, joined([400, 300]))
		await drag(page, { x: 570, y: 410 }, { x: 90, y: 90 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'k'])
		await drag(page, { x: 180, y: 150 }, { x: 280, y: 150 })
		expect((await readShape(page, 'A')).x).toBe(200)
		expect((await readShape(page, 'B')).x).toBe(500)
		await expectRoute(
			page,
			'k',
			Z.map(([x, y]) => [x + 100, y]),
		)
		const ends = await endsOf(page, 'k')
		expect([ends.from.shape, ends.to.shape]).toEqual(['A', 'B'])
	})

	test('A connector is not a target of the guides', async ({ page }) => {
		await seed(page, {
			shapes: [
				connector('k', { x: 300, y: 300 }, { x: 500, y: 400 }),
				bar('C', undefined, 800, 500, 200, 44),
			],
			settings: { nonOverlap: false },
		} as Document)
		await drag(page, { x: 900, y: 522 }, { x: 900, y: 324 }, { release: false })
		expect((await readGuides(page)).lines).toEqual([])
		await page.mouse.up()
		expect((await readShape(page, 'C')).y).toBe(302)
	})
})

test.describe('A connector follows its elements live', () => {
	test('Moving an element and its connector is one undo step', async ({ page }) => {
		await openEditor(page)
		await seed(page, joined([400, 100]))
		const history = await readHistory(page)
		await drag(page, { x: 480, y: 150 }, { x: 480, y: 250 })
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
		await undo(page)
		expect((await readShape(page, 'B')).y).toBe(100)
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 150],
		])
		await redo(page)
		expect((await readShape(page, 'B')).y).toBe(200)
		await expectRoute(page, 'k', [
			[260, 150],
			[330, 150],
			[330, 250],
			[400, 250],
		])
	})
})

test.describe('Every change of a connector is one undo step', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Turning an element and its connector is one undo step', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				connector('k', { shape: 'A', anchor: 'right' }, { x: 600, y: 400 }),
			]),
		)
		const before = await readRoute(page, 'k')
		await click(page, { x: 180, y: 150 })
		await rotateTo(page, 'A', 90, { shift: true })
		expect((await readShape(page, 'A')).angle).toBe(90)
		const turned = await readRoute(page, 'k')
		expect(turned).not.toEqual(before)
		await undo(page)
		expect((await readShape(page, 'A')).angle).toBeUndefined()
		expect(await readRoute(page, 'k')).toEqual(before)
		await redo(page)
		expect((await readShape(page, 'A')).angle).toBe(90)
		expect(await readRoute(page, 'k')).toEqual(turned)
	})

	test('Bringing a connector to the front is one undo step', async ({ page }) => {
		// The connector, then a Post-it that its line crosses, in the free stack.
		await seed(
			page,
			free([
				connector('k', { x: 100, y: 300 }, { x: 700, y: 300 }),
				postIt('P', 300, 200, 200, 200),
			]),
		)
		const order = async () => (await readShapes(page)).map((s) => s.id)
		expect(await order()).toEqual(['k', 'P'])
		await click(page, { x: 150, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.keyboard.press(']')
		expect(await order()).toEqual(['P', 'k'])
		await undo(page)
		expect(await order()).toEqual(['k', 'P'])
		await redo(page)
		expect(await order()).toEqual(['P', 'k'])
	})
})

test.describe('A selected connector shows its two end handles', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, free([connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })]))
	})

	test('A selected connector shows two end handles', async ({ page }) => {
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		const handles = page.locator('[data-part="end-handle"]')
		await expect(handles).toHaveCount(2)
		for (const [end, point] of [
			['from', { x: 300, y: 300 }],
			['to', { x: 500, y: 400 }],
		] as const) {
			const box = await page.locator(`[data-part="end-handle"][data-end="${end}"]`).boundingBox()
			const at = await toScreen(page, point)
			expect(box, end).not.toBeNull()
			if (!box) continue
			expect(Math.abs(box.x + box.width / 2 - at.x), end).toBeLessThan(1)
			expect(Math.abs(box.y + box.height / 2 - at.y), end).toBeLessThan(1)
		}
		// No resize handle, no rotation handle and no box outline for a connector.
		await expect(page.locator('[data-testid^="handle-"]')).toHaveCount(0)
		await expect(page.getByTestId('rotate-handle')).toHaveCount(0)
		const outline = page.getByTestId('selection-k')
		await expect(outline.locator('rect, ellipse, polygon')).toHaveCount(0)
		for (const d of await outline
			.locator('path')
			.evaluateAll((n) => n.map((p) => p.getAttribute('d'))))
			expect(d ?? '').toBe('')
	})

	test('Enter opens the empty label of a connector', async ({ page }) => {
		// Spec `connectors` changed by `connector-label` (design D1): the scenario keeps its name;
		// a click on the line then Enter opens the empty label of the connector.
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('k')
		await expect(page.getByTestId('text-editor-input')).toHaveText('')
		expect(await selectedIds(page)).toEqual(['k'])
	})

	test('A selected connector shows no shape toolbar', async ({ page }) => {
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.getByTestId('connector-style-toolbar')).toBeVisible()
		await expect(page.getByTestId('shape-toolbar')).toHaveCount(0)
		await expect(page.getByTestId('shape-style-toolbar')).toHaveCount(0)
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
	})
})

// ------------------------------------------------------------------ connectors-draw

/**
 * Spec `connectors` (change `connectors-draw`): the four connection handles of the only selected
 * connectable shape, drawing a connector from them, the snap of a dragged end, moving an end, and
 * the one undo step of each gesture. The tests press a handle by its document point (`toScreen`).
 */

/** The four handles of the rectangle A of 160 by 100 at (100, 100), at 100 % zoom. */
const A_HANDLES: [string, Anchor, number, number][] = [
	['A', 'top', 180, 86],
	['A', 'right', 274, 150],
	['A', 'bottom', 180, 214],
	['A', 'left', 86, 150],
]

const connectionHandles = (page: Page) => page.locator('[data-part="connection-handle"]')

test.describe('A selected element shows four connection handles', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The handles sit just outside the middles of the sides', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(connectionHandles(page)).toHaveCount(4)
		expect(await connectionHandlePoints(page)).toEqual(A_HANDLES)
		// Each disc is drawn where its document point lies on the screen.
		for (const [, anchor, x, y] of A_HANDLES) {
			const box = await page
				.locator(`[data-part="connection-handle"][data-anchor="${anchor}"]`)
				.boundingBox()
			const at = await toScreen(page, { x, y })
			expect(box, anchor).not.toBeNull()
			if (!box) continue
			expect(Math.abs(box.x + box.width / 2 - at.x), anchor).toBeLessThan(1)
			expect(Math.abs(box.y + box.height / 2 - at.y), anchor).toBeLessThan(1)
		}
	})

	test('The handles are blue discs with a white ring', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await click(page, { x: 180, y: 150 })
		const handles = await readConnectionHandles(page)
		expect(handles).toHaveLength(4)
		for (const h of handles) {
			expect(h.r * 2, h.anchor).toBe(10)
			expect(h.fill.toLowerCase(), h.anchor).toBe('#2f80ed')
			expect(['#fff', '#ffffff', 'white']).toContain(h.stroke.toLowerCase())
			expect(h.strokeWidth, h.anchor).toBe(1.5)
		}
		// Hidden from screen readers like the other handles.
		for (const hidden of await connectionHandles(page).evaluateAll((n) =>
			n.map((el) => el.closest('[aria-hidden="true"]') !== null),
		))
			expect(hidden).toBe(true)
	})

	test('The handles keep their size and their distance at every zoom', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await connectionHandlePoints(page)).toEqual([
			['A', 'top', 180, 93],
			['A', 'right', 267, 150],
			['A', 'bottom', 180, 207],
			['A', 'left', 93, 150],
		])
		for (const h of await readConnectionHandles(page)) expect(h.r * 2).toBe(10)
		// The drawn box holds the disc of 10 and its white ring of 1.5 centred on its edge: 11.5
		// screen pixels at every zoom (it would be twice as wide if it followed the zoom).
		const box = await connectionHandles(page).first().boundingBox()
		expect(box?.width ?? 0).toBeCloseTo(11.5, 0)
	})

	test('Every connectable kind shows the handles', async ({ page }) => {
		const kinds: [string, number, number][] = [
			['baseStronglyAligned', 400, 300],
			['turfTeamOfTeams', 400, 300],
			['crewBar', 300, 44],
			['forumProduct', 300, 200],
			['shapeOval', 160, 100],
			['shapeRect', 160, 100],
			['shapeDiamond', 160, 100],
			['shapeTriangle', 120, 104],
			['image', 200, 150],
			['postIt', 200, 200],
			['text', 200, 40],
			['card', 200, 280],
		]
		for (const [kind, w, h] of kinds) {
			await seed(page, free([{ id: 's', kind, x: 100, y: 100, w, h }]))
			await selectAllShortcut(page)
			expect(await selectedIds(page), kind).toEqual(['s'])
			await expect(connectionHandles(page), kind).toHaveCount(4)
			const anchors = (await readConnectionHandles(page)).map((x) => `${x.shape}:${x.anchor}`)
			expect(anchors, kind).toEqual(['s:top', 's:right', 's:bottom', 's:left'])
		}
	})

	test('The small markers show no connection handle', async ({ page }) => {
		const kinds: [string, number, number][] = [
			['base', 64, 64],
			['avatarSmiling', 48, 48],
			['starMaintenance', 40, 40],
			['lifecycleBadge', 40, 40],
			['teamSteady', 60, 60],
		]
		for (const [kind, w, h] of kinds) {
			await seed(page, free([{ id: 's', kind, x: 100, y: 100, w, h }]))
			await selectAllShortcut(page)
			expect(await selectedIds(page), kind).toEqual(['s'])
			await expect(connectionHandles(page), kind).toHaveCount(0)
		}
	})

	test('The legend and a connector show no connection handle', async ({ page }) => {
		await seed(page, free([{ id: 'L', kind: 'legend', x: 100, y: 100, w: 200, h: 200 }]))
		await selectAllShortcut(page)
		expect(await selectedIds(page)).toEqual(['L'])
		await expect(connectionHandles(page)).toHaveCount(0)
		await seed(page, free([connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })]))
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(connectionHandles(page)).toHaveCount(0)
	})

	test('The handles go with a deleted element', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await click(page, { x: 180, y: 150 })
		await expect(connectionHandles(page)).toHaveCount(4)
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toHaveLength(0)
		await expect(connectionHandles(page)).toHaveCount(0)
	})

	test('The handles go with a Base reduced to a marker', async ({ page }) => {
		await seed(page, free([base('B', 100, 100, 416, 400)]))
		await click(page, { x: 300, y: 450 })
		expect(await selectedIds(page)).toEqual(['B'])
		await expect(connectionHandles(page)).toHaveCount(4)
		await page.getByTestId('base-marker').click()
		expect((await readShape(page, 'B')).w).toBe(64)
		await expect(connectionHandles(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['B'])
	})

	test('The handles stay on their page', async ({ page }) => {
		await seed(page, {
			...paged([rect('A', 100, 100)], [{ id: 'page-5', name: 'Page 2', shapes: [] }]),
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 180, y: 150 })
		await expect(connectionHandles(page)).toHaveCount(4)
		await switchPage(page, 'page-5')
		await expect(connectionHandles(page)).toHaveCount(0)
		await switchPage(page, 'page-0')
		await expect(connectionHandles(page)).toHaveCount(4)
		expect(await connectionHandlePoints(page)).toEqual(A_HANDLES)
	})

	test('The handles hide while the text is open', async ({ page }) => {
		await seed(page, free([postIt('P', 100, 100)]))
		await click(page, { x: 200, y: 200 })
		await expect(connectionHandles(page)).toHaveCount(4)
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(page)).toBe('P')
		await expect(connectionHandles(page)).toHaveCount(0)
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		await expect(connectionHandles(page)).toHaveCount(4)
	})

	test('The handles hide while the element is dragged', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await click(page, { x: 180, y: 150 })
		await expect(connectionHandles(page)).toHaveCount(4)
		await drag(page, { x: 180, y: 150 }, { x: 280, y: 150 }, { release: false })
		await expect(connectionHandles(page)).toHaveCount(0)
		await release(page)
		expect(await connectionHandlePoints(page)).toEqual([
			['A', 'top', 280, 86],
			['A', 'right', 374, 150],
			['A', 'bottom', 280, 214],
			['A', 'left', 186, 150],
		])
	})

	test('The handles hide while a creation tool is armed', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await click(page, { x: 180, y: 150 })
		await expect(connectionHandles(page)).toHaveCount(4)
		await armTool(page, 'postIt')
		await expect(connectionHandles(page)).toHaveCount(0)
	})

	test('The connection handles are not in an export', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await click(page, { x: 180, y: 150 })
		await expect(connectionHandles(page)).toHaveCount(4)
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		expect(await svgQuery(page, svg, '[data-shape-id="A"]')).toHaveLength(1)
		expect(await svgQuery(page, svg, '[data-part="connection-handle"]')).toHaveLength(0)
		expect(svg).not.toContain('connection-handle')
	})
})

const A_RIGHT = { x: 274, y: 150 }

test.describe('Dragging a connection handle draws a connector', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, free([rect('A', 100, 100)]))
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A drag to an empty point leaves a free end', async ({ page }) => {
		await drawFrom(page, A_RIGHT, { x: 500, y: 400 })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		if (!k) return
		expect(await attachmentOf(page, k, 'from')).toBe('A:right')
		expect(await attachmentOf(page, k, 'to')).toBe('free')
		const to = (await endsOf(page, k)).to
		expect(to.x).toBeCloseTo(500, 0)
		expect(to.y).toBeCloseTo(400, 0)
		const route = await readRoute(page, k)
		expect(route.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
			[260, 150],
			[500, 150],
			[500, 400],
		])
	})

	test('The route is drawn during the drag', async ({ page }) => {
		await drawFrom(page, A_RIGHT, { x: 500, y: 400 }, { release: false })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		if (!k) return
		expect(await attachmentOf(page, k, 'from')).toBe('A:right')
		await expect(line(page, k)).toHaveCount(1)
		const route = await readRoute(page, k)
		expect(route.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
			[260, 150],
			[500, 150],
			[500, 400],
		])
		await release(page)
	})

	test('A drawn connector is an elbow with the default look and is selected', async ({ page }) => {
		await drawFrom(page, A_RIGHT, { x: 500, y: 400 })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		if (!k) return
		const s = await readShape(page, k)
		expect((s as { connector?: { route: string } }).connector?.route).toBe('elbow')
		expect(s.stroke).toBeUndefined()
		expect(s.strokeWidth).toBeUndefined()
		await expect(line(page, k)).toHaveAttribute('stroke', '#000000')
		await expect(line(page, k)).toHaveAttribute('stroke-width', '2')
		expect(await selectedIds(page)).toEqual([k])
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
		await expect(connectionHandles(page)).toHaveCount(0)
	})

	test('A drawn connector goes on top of the free stack', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100), postIt('P', 600, 100)]))
		await click(page, { x: 180, y: 150 })
		await drawFrom(page, A_RIGHT, { x: 500, y: 400 })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		const shapes = await readShapes(page)
		expect(shapes[shapes.length - 1]?.id).toBe(k)
		expect(shapes[shapes.length - 1]?.parent).toBeUndefined()
	})

	test('The magnet does not move a free end', async ({ page }) => {
		await seed(page, {
			shapes: [rect('A', 100, 100)],
			settings: { nonOverlap: false, guides: false, snap: true },
		} as Document)
		await click(page, { x: 180, y: 150 })
		await drawFrom(page, A_RIGHT, { x: 507, y: 413 })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		if (!k) return
		const to = (await endsOf(page, k)).to
		expect(to.x).toBeCloseTo(507, 0)
		expect(to.y).toBeCloseTo(413, 0)
	})
})

test.describe('An end snaps to the connection handle of an element', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, free([rect('A', 100, 100), rect('B', 400, 100)]))
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
	})

	/** The end of the only connector of the page: its attachment and its point. */
	async function theEnd(page: Page) {
		const [k] = await connectorIds(page)
		if (!k) throw new Error('no connector')
		const to = (await endsOf(page, k)).to
		return { k, at: await attachmentOf(page, k, 'to'), x: to.x, y: to.y }
	}

	test('The handles under the pointer light up', async ({ page }) => {
		await drawFrom(page, A_RIGHT, { x: 480, y: 150 }, { release: false })
		expect(await connectionHandlePoints(page)).toEqual([
			['B', 'top', 480, 86],
			['B', 'right', 574, 150],
			['B', 'bottom', 480, 214],
			['B', 'left', 386, 150],
		])
		await release(page)
	})

	test('A release on the handle of another element attaches the end', async ({ page }) => {
		await drawFrom(page, A_RIGHT, { x: 386, y: 150 })
		const end = await theEnd(page)
		expect(end.at).toBe('B:left')
		expect(await attachmentOf(page, end.k, 'from')).toBe('A:right')
		await expectRoute(page, end.k, [
			[260, 150],
			[400, 150],
		])
	})

	test('A release within 16 screen pixels attaches the end', async ({ page }) => {
		await drawFrom(page, A_RIGHT, { x: 386, y: 162 })
		const end = await theEnd(page)
		expect(end.at).toBe('B:left')
		expect([round(end.x), round(end.y)]).toEqual([400, 150])
	})

	test('A release farther than 16 screen pixels leaves the end free', async ({ page }) => {
		await drawFrom(page, A_RIGHT, { x: 386, y: 170 })
		const end = await theEnd(page)
		expect(end.at).toBe('free')
		expect(end.x).toBeCloseTo(386, 0)
		expect(end.y).toBeCloseTo(170, 0)
	})

	test('The snap distance does not follow the zoom', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		await click(page, { x: 180, y: 150 })
		// At 200 % the right handle of A is at (267, 150), the left handle of B at (393, 150); 12
		// screen pixels are 6 document units, 20 are 10.
		await drawFrom(page, { x: 267, y: 150 }, { x: 393, y: 156 })
		await page.waitForTimeout(600)
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drawFrom(page, { x: 267, y: 150 }, { x: 393, y: 160 })
		const [first, second] = await connectorIds(page)
		if (!first || !second) throw new Error('two connectors expected')
		expect(await attachmentOf(page, first, 'to')).toBe('B:left')
		expect(await attachmentOf(page, second, 'to')).toBe('free')
		const to = (await endsOf(page, second)).to
		expect(to.x).toBeCloseTo(393, 0)
		expect(to.y).toBeCloseTo(160, 0)
	})

	test('The nearest handle wins', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100), rect('B', 400, 100), rect('C', 330, 180, 100, 60)]))
		await click(page, { x: 180, y: 150 })
		await drawFrom(page, A_RIGHT, { x: 384, y: 160 })
		const end = await theEnd(page)
		expect(end.at).toBe('C:top')
		expect([round(end.x), round(end.y)]).toEqual([380, 180])
	})

	test('A release on a handle of the same element attaches the end', async ({ page }) => {
		await drawFrom(page, A_RIGHT, { x: 180, y: 214 })
		const end = await theEnd(page)
		expect(await attachmentOf(page, end.k, 'from')).toBe('A:right')
		expect(end.at).toBe('A:bottom')
	})

	test('A Base drawn as a marker is no target', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100), base('M', 400, 100, 64, 64)]))
		await click(page, { x: 180, y: 150 })
		// 14 screen pixels to the right of the middle of the right side of the marker.
		await drawFrom(page, A_RIGHT, { x: 478, y: 132 }, { release: false })
		const lit = await readConnectionHandles(page)
		expect(lit.filter((h) => h.shape === 'M')).toEqual([])
		await release(page)
		const end = await theEnd(page)
		expect(end.at).toBe('free')
		expect(end.x).toBeCloseTo(478, 0)
		expect(end.y).toBeCloseTo(132, 0)
	})
})

test.describe('Dragging an end of a selected connector detaches and attaches it', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	/** `joined` from (400, 100) with `extra` shapes, the connector `k` selected by its line. */
	async function selectJoined(page: Page, extra: Document['shapes'] = []): Promise<void> {
		const doc = joined([400, 100])
		await seed(page, {
			...doc,
			shapes: [...doc.shapes.slice(0, 2), ...extra, ...doc.shapes.slice(2)],
		})
		await click(page, { x: 330, y: 150 })
		expect(await selectedIds(page)).toEqual(['k'])
	}

	test('Dragging an attached end leaves it free', async ({ page }) => {
		await selectJoined(page)
		await drawFrom(page, { x: 400, y: 150 }, { x: 500, y: 400 })
		expect(await attachmentOf(page, 'k', 'from')).toBe('A:right')
		expect(await attachmentOf(page, 'k', 'to')).toBe('free')
		await expectRoute(page, 'k', [
			[260, 150],
			[500, 150],
			[500, 400],
		])
		expect(await selectedIds(page)).toEqual(['k'])
		const a = await readShape(page, 'A')
		const b = await readShape(page, 'B')
		expect([a.x, a.y, b.x, b.y]).toEqual([100, 100, 400, 100])
	})

	test('Dropping a free end on a handle attaches it', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				rect('B', 400, 100),
				connector('k', { shape: 'A', anchor: 'right' }, { x: 500, y: 400 }),
			]),
		)
		await click(page, { x: 500, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		await drawFrom(page, { x: 500, y: 400 }, { x: 480, y: 214 })
		expect(await attachmentOf(page, 'k', 'to')).toBe('B:bottom')
		const to = (await endsOf(page, 'k')).to
		expect([round(to.x), round(to.y)]).toEqual([480, 200])
	})

	test('Moving the start of a connector to another element', async ({ page }) => {
		await selectJoined(page, [rect('C', 100, 300)])
		await drawFrom(page, { x: 260, y: 150 }, { x: 274, y: 350 })
		expect(await attachmentOf(page, 'k', 'from')).toBe('C:right')
		const from = (await endsOf(page, 'k')).from
		expect([round(from.x), round(from.y)]).toEqual([260, 350])
		expect(await attachmentOf(page, 'k', 'to')).toBe('B:left')
	})

	test('A press on an end handle over an element drags the end', async ({ page }) => {
		await selectJoined(page)
		await drawFrom(page, { x: 400, y: 150 }, { x: 400, y: 250 }, { release: false })
		const to = (await endsOf(page, 'k')).to
		expect(to.x).toBeCloseTo(400, 0)
		expect(to.y).toBeCloseTo(250, 0)
		expect(await selectedIds(page)).toEqual(['k'])
		await release(page)
		expect(await selectedIds(page)).toEqual(['k'])
		const b = await readShape(page, 'B')
		expect([b.x, b.y]).toEqual([400, 100])
	})

	test('A press on an end handle without moving changes nothing', async ({ page }) => {
		await selectJoined(page)
		const before = await readHistory(page)
		await drawFrom(page, { x: 400, y: 150 }, { x: 403, y: 150 }, { steps: 3 })
		expect(await attachmentOf(page, 'k', 'to')).toBe('B:left')
		expect(await selectedIds(page)).toEqual(['k'])
		expect(await readHistory(page)).toEqual(before)
	})

	test('Escape gives the end back', async ({ page }) => {
		await selectJoined(page)
		const before = await readHistory(page)
		await drawFrom(page, { x: 400, y: 150 }, { x: 500, y: 400 }, { release: false })
		expect(await attachmentOf(page, 'k', 'to')).toBe('free')
		await page.keyboard.press('Escape')
		const far = await toScreen(page, { x: 600, y: 500 })
		await page.mouse.move(far.x, far.y, { steps: 4 })
		await release(page)
		expect(await attachmentOf(page, 'k', 'to')).toBe('B:left')
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 150],
		])
		expect(await readHistory(page)).toEqual(before)
	})

	test('An end is not attached to the anchor of the other end', async ({ page }) => {
		await selectJoined(page)
		await drawFrom(page, { x: 400, y: 150 }, { x: 274, y: 150 })
		expect(await attachmentOf(page, 'k', 'from')).toBe('A:right')
		expect(await attachmentOf(page, 'k', 'to')).toBe('free')
		const to = (await endsOf(page, 'k')).to
		expect(to.x).toBeCloseTo(274, 0)
		expect(to.y).toBeCloseTo(150, 0)
	})
})

test.describe('Drawing a connector and moving an end are one undo step each', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Drawing a connector is one undo step', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100), rect('B', 400, 100)]))
		await click(page, { x: 180, y: 150 })
		const before = await readHistory(page)
		await drawFrom(page, A_RIGHT, { x: 386, y: 150 })
		const [k] = await connectorIds(page)
		if (!k) throw new Error('no connector')
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(await connectorIds(page)).toEqual([])
		await redo(page)
		expect(await connectorIds(page)).toEqual([k])
		expect(await attachmentOf(page, k, 'from')).toBe('A:right')
		expect(await attachmentOf(page, k, 'to')).toBe('B:left')
		await expectRoute(page, k, [
			[260, 150],
			[400, 150],
		])
	})

	test('Moving an end is one undo step', async ({ page }) => {
		await seed(page, joined([400, 100]))
		await click(page, { x: 330, y: 150 })
		expect(await selectedIds(page)).toEqual(['k'])
		const before = await readHistory(page)
		await drawFrom(page, { x: 400, y: 150 }, { x: 500, y: 400 })
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(await attachmentOf(page, 'k', 'to')).toBe('B:left')
		await expectRoute(page, 'k', [
			[260, 150],
			[400, 150],
		])
		await redo(page)
		expect(await attachmentOf(page, 'k', 'to')).toBe('free')
		await expectRoute(page, 'k', [
			[260, 150],
			[500, 150],
			[500, 400],
		])
	})

	test('A canceled drawing leaves no step', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await drawFrom(page, { x: 180, y: 150 }, { x: 180, y: 200 })
		expect((await readShape(page, 'A')).y).toBe(150)
		await undo(page)
		expect((await readShape(page, 'A')).y).toBe(100)
		const before = await readHistory(page)
		await page.waitForTimeout(600)
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drawFrom(page, A_RIGHT, { x: 374, y: 150 }, { release: false })
		await page.keyboard.press('Escape')
		await release(page)
		expect(await connectorIds(page)).toEqual([])
		expect(await readHistory(page)).toEqual(before)
		await redo(page)
		expect((await readShape(page, 'A')).y).toBe(150)
	})
})

test.describe('The curve route leaves each anchor perpendicular to its side', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	/** A and B at (100, 100) and `b`, joined by a curve from the right of A to `to` of B. */
	const curved = (b: P, to: Anchor = 'left') =>
		free([
			rect('A', 100, 100),
			rect('B', b[0], b[1]),
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: to }, 'curve'),
		])

	const S: P[] = [
		[260, 150],
		[360, 150],
		[280, 310],
		[380, 310],
	]

	test('The curve leaves the anchors perpendicular', async ({ page }) => {
		await seed(page, curved([380, 260]))
		await expectRoute(page, 'k', S)
		// Drawn as one cubic curve through those control points, from the box of the route.
		const d = (await line(page, 'k').getAttribute('d')) ?? ''
		expect(d).toMatch(/^M [-\d.]+ [-\d.]+ C /)
		const s = await readShape(page, 'k')
		const numbers = d.match(/-?[\d.]+/g)?.map(Number) ?? []
		const absolute = [0, 2, 4, 6].map(
			(i): P => [round((numbers[i] ?? 0) + s.x), round((numbers[i + 1] ?? 0) + s.y)],
		)
		expect(absolute).toEqual(S)
	})

	test('The curve leaves a turned anchor along its turned direction', async ({ page }) => {
		// A rectangle of 160 by 100 at (100, 100) turned by 30 degrees about its centre (180, 150).
		const t = (30 * Math.PI) / 180
		const x = 180 - (80 * Math.cos(t) - 50 * Math.sin(t))
		const y = 150 - (80 * Math.sin(t) + 50 * Math.cos(t))
		await seed(
			page,
			free([
				{ ...rect('A', x, y), angle: 30 },
				connector('k', { shape: 'A', anchor: 'top' }, { x: 405, y: 106.7 }, 'curve'),
			]),
		)
		const [start, control] = await readRoute(page, 'k')
		expect(start?.x).toBeCloseTo(205, 2)
		expect(start?.y).toBeCloseTo(106.7, 2)
		expect(control?.x).toBeCloseTo(255, 2)
		expect(control?.y).toBeCloseTo(20.1, 2)
	})

	test('A free end of a curve pulls towards the other end', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				connector('k', { shape: 'A', anchor: 'right' }, { x: 460, y: 300 }, 'curve'),
			]),
		)
		await expectRoute(page, 'k', [
			[260, 150],
			[385, 150],
			[360, 225],
			[460, 300],
		])
	})

	test('Two free ends give a straight curve', async ({ page }) => {
		await seed(page, free([connector('k', { x: 300, y: 300 }, { x: 500, y: 300 }, 'curve')]))
		await expectRoute(page, 'k', [
			[300, 300],
			[400, 300],
			[400, 300],
			[500, 300],
		])
	})

	test('The pull of the curve is clamped', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				rect('B', 1060, 100),
				connector('long', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, 'curve'),
				connector('short', { shape: 'A', anchor: 'right' }, { x: 270, y: 150 }, 'curve'),
			]),
		)
		await expectRoute(page, 'long', [
			[260, 150],
			[460, 150],
			[860, 150],
			[1060, 150],
		])
		await expectRoute(page, 'short', [
			[260, 150],
			[280, 150],
			[250, 150],
			[270, 150],
		])
	})

	test('A curve follows a moved element', async ({ page }) => {
		await seed(page, curved([380, 260]))
		await drawFrom(page, { x: 460, y: 310 }, { x: 460, y: 410 }, { release: false })
		const during = await readRoute(page, 'k')
		expect(during[3]).toEqual({ x: 380, y: 410 })
		expect(during[2]?.y).toBeCloseTo(410, 6)
		expect(during[2]?.x ?? 0).toBeLessThan(380)
		await page.mouse.up()
		await undo(page)
		await expectRoute(page, 'k', S)
	})

	test('A curve is hit along its length', async ({ page }) => {
		await seed(page, curved([380, 260]))
		await click(page, { x: 307, y: 175 })
		expect(await selectedIds(page)).toEqual(['k'])
		await click(page, { x: 700, y: 600 })
		expect(await selectedIds(page)).toEqual([])
		await click(page, { x: 307, y: 212 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('The box of a curve holds the curve and not its control points', async ({ page }) => {
		await seed(page, curved([100, 300], 'right'))
		await expectRoute(page, 'k', [
			[260, 150],
			[360, 150],
			[360, 350],
			[260, 350],
		])
		const s = await readShape(page, 'k')
		expect([round(s.x), round(s.y), round(s.x + s.w), round(s.y + s.h)]).toEqual([
			260, 150, 335, 350,
		])
	})
})

// ------------------------------------------------------------- change `edit-bezier-connectors`

/** Rectangles A at (100, 100) and B at (380, 260), both 160 by 100. */
const rectsAB = () => [rect('A', 100, 100), rect('B', 380, 260)]

/**
 * The curve `id` with free ends at (300, 300) and (500, 300) holding the knot (400, 200) with the
 * handles (375, 200) and (425, 200), the start handle (350, 300) and the end handle at `end` from
 * its end ((450, 300) by default).
 */
function freeEdited(id = 'c', end: P = [-50, 0], text?: string): Document['shapes'][number] {
	const c = connector(id, { x: 300, y: 300 }, { x: 500, y: 300 }, 'curve')
	c.connector.path = {
		start: [50, 0],
		end,
		knots: [{ x: 400, y: 200, in: [-25, 0], out: [25, 0] }],
	}
	return text === undefined ? c : { ...c, text }
}

/** Opens a file holding `shapes` (guides and non-overlap off) and returns the window it opens in. */
async function openShapes(
	page: Page,
	shapes: Document['shapes'],
	settings: Record<string, boolean> = {},
): Promise<Page> {
	await openEditor(page)
	const doc = free(shapes)
	return openFile(
		page,
		buildTtufx({ document: { ...doc, settings: { ...doc.settings, ...settings } } as Document }),
	)
}

/** A client rectangle of the board in document units. */
async function inDocument(
	page: Page,
	box: { x: number; y: number; width: number; height: number },
): Promise<{ x: number; y: number; w: number; h: number }> {
	const camera = await readCamera(page)
	const board = await page.getByTestId('board').boundingBox()
	if (!board) throw new Error('no board')
	return {
		x: (box.x - board.x) / camera.zoom + camera.x,
		y: (box.y - board.y) / camera.zoom + camera.y,
		w: box.width / camera.zoom,
		h: box.height / camera.zoom,
	}
}

test.describe('An edited curve is the line of the connector everywhere', () => {
	test('An edited curve is hit along its length and not along its chord', async ({ page }) => {
		const opened = await openShapes(page, [freeEdited()])
		await click(opened, { x: 359.38, y: 250 })
		expect(await selectedIds(opened)).toEqual(['c'])
		await click(opened, { x: 700, y: 500 })
		expect(await selectedIds(opened)).toEqual([])
		await click(opened, { x: 400, y: 299 })
		expect(await selectedIds(opened)).toEqual([])
	})

	test('The box of an edited curve holds the curve', async ({ page }) => {
		const opened = await openShapes(page, [freeEdited()])
		await expectRoute(opened, 'c', [
			[300, 300],
			[350, 300],
			[375, 200],
			[400, 200],
			[425, 200],
			[450, 300],
			[500, 300],
		])
		const s = await readShape(opened, 'c')
		expect([round(s.x), round(s.y), round(s.x + s.w), round(s.y + s.h)]).toEqual([
			300, 200, 500, 300,
		])
		// The board draws the two segments relative to the corner of the box.
		await expect(line(opened, 'c')).toHaveAttribute(
			'd',
			'M 0 100 C 50 100 75 0 100 0 C 125 0 150 100 200 100',
		)
	})

	test('The label sits at its fraction of the edited curve', async ({ page }) => {
		const opened = await openShapes(page, [freeEdited('c', [-50, 0], '::center:: Yes')])
		const label = opened.locator('[data-shape-id="c"] [data-part="label"]')
		await expect(label).toHaveCount(1)
		const box = await label.boundingBox()
		if (!box) throw new Error('no label drawn')
		const field = await inDocument(opened, box)
		expect(Math.abs(field.x + field.w / 2 - 400)).toBeLessThanOrEqual(0.5)
		expect(Math.abs(field.y + field.h / 2 - 200)).toBeLessThanOrEqual(0.5)
	})

	test('The end arrowhead follows the last control handle', async ({ page }) => {
		const opened = await openShapes(page, [freeEdited('c', [-50, -50])])
		const head = await readHead(opened, 'c', 'end')
		expect(head?.kind).toBe('arrow')
		expect(pointSet(head?.points ?? [])).toEqual([
			[489.39, 296.46],
			[496.46, 289.39],
			[500, 300],
		])
	})
})

test.describe('Path editing keeps the automatic curve and the other routes', () => {
	test('A curve saved without a path opens as the automatic curve', async ({ page }) => {
		const opened = await openShapes(page, [...rectsAB(), curveAB('k')])
		expect(await readRoute(opened, 'k')).toEqual(AUTO_ROUTE)
		expect(await readHistory(opened)).toMatchObject({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe('TimeToUnfix')
	})
})

/** Rectangles A at (100, 100) and B at (400, 300), both 160 by 100 (edit-orthogonal-connectors). */
const rectsAB2 = () => [rect('A', 100, 100), rect('B', 400, 300)]

test.describe('Path editing keeps the automatic curve and the other routes', () => {
	test('A right-angle connector saved without waypoints opens as the automatic route', async ({
		page,
	}) => {
		const opened = await openShapes(page, [...rectsAB2(), elbowAB('k')])
		expect(await readRoute(opened, 'k')).toEqual(ELBOW_AB)
		expect(await readHistory(opened)).toMatchObject({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe('TimeToUnfix')
	})
})

/**
 * The right-angle connector `id` with free ends at (300, 300) and (500, 300) holding the manual
 * route (300, 300), (300, 200), (500, 200), (500, 300).
 */
function freeU(id = 'c', text?: string): Document['shapes'][number] {
	const c = connector(id, { x: 300, y: 300 }, { x: 500, y: 300 })
	c.connector.waypoints = [
		[300, 200],
		[500, 200],
	]
	return text === undefined ? c : { ...c, text }
}

/** The route of `freeU`. */
const FREE_U: P[] = [
	[300, 300],
	[300, 200],
	[500, 200],
	[500, 300],
]

test.describe('An edited right-angle route is the line of the connector everywhere', () => {
	test('An edited right-angle route is hit along its length and not along its chord', async ({
		page,
	}) => {
		const opened = await openShapes(page, [freeU()])
		await expectRoute(opened, 'c', FREE_U)
		await click(opened, { x: 400, y: 201 })
		expect(await selectedIds(opened)).toEqual(['c'])
		await click(opened, { x: 700, y: 500 })
		expect(await selectedIds(opened)).toEqual([])
		await click(opened, { x: 400, y: 299 })
		expect(await selectedIds(opened)).toEqual([])
	})

	test('The box of an edited right-angle route holds the route', async ({ page }) => {
		const opened = await openShapes(page, [freeU()])
		await expectRoute(opened, 'c', FREE_U)
		const s = await readShape(opened, 'c')
		expect([round(s.x), round(s.y), round(s.x + s.w), round(s.y + s.h)]).toEqual([
			300, 200, 500, 300,
		])
	})

	test('The label sits at its fraction of the edited right-angle route', async ({ page }) => {
		const opened = await openShapes(page, [freeU('c', '::center:: Yes')])
		await expectRoute(opened, 'c', FREE_U)
		const label = opened.locator('[data-shape-id="c"] [data-part="label"]')
		await expect(label).toHaveCount(1)
		const box = await label.boundingBox()
		if (!box) throw new Error('no label drawn')
		const field = await inDocument(opened, box)
		expect(Math.abs(field.x + field.w / 2 - 400)).toBeLessThanOrEqual(0.5)
		expect(Math.abs(field.y + field.h / 2 - 200)).toBeLessThanOrEqual(0.5)
	})

	test('The end arrowhead follows the last segment of the edited route', async ({ page }) => {
		const opened = await openShapes(page, [freeU()])
		await expectRoute(opened, 'c', FREE_U)
		const head = await readHead(opened, 'c', 'end')
		expect(head?.kind).toBe('arrow')
		expect(pointSet(head?.points ?? [])).toEqual([
			[495, 290],
			[500, 300],
			[505, 290],
		])
	})
})

/** The path handles of `part` (`path-knot` or `path-control`) as their document points, rounded. */
async function pathPoints(
	page: Page,
	part: 'path-knot' | 'path-control' | 'path-segment',
): Promise<P[]> {
	return page
		.locator(`[data-part="${part}"]`)
		.evaluateAll((nodes) =>
			nodes.map((n) => [Number(n.getAttribute('data-x')), Number(n.getAttribute('data-y'))]),
		)
		.then((list) => list.map(([x, y]): P => [round(x ?? 0), round(y ?? 0)]))
}

/** The window of an opened file holding A and B joined by the curve `k` with `path`. */
async function openCurveAB(page: Page, path?: typeof SPEC_PATH): Promise<Page> {
	return openShapes(page, [...rectsAB(), curveAB('k', path)])
}

test.describe('A selected curve connector shows its knots and control handles', () => {
	test('An automatic curve shows its two control handles', async ({ page }) => {
		const opened = await openCurveAB(page)
		await click(opened, { x: 320, y: 230 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(2)
		expect(await pathPoints(opened, 'path-control')).toEqual([
			[360, 150],
			[280, 310],
		])
		await expect(opened.locator('[data-part="path-arm"]')).toHaveCount(2)
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
		await expect(opened.locator('[data-part="end-handle"]')).toHaveCount(2)
	})

	test('An edited curve shows its knots and all its control handles', async ({ page }) => {
		const opened = await openCurveAB(page, SPEC_PATH)
		await click(opened, { x: 289.77, y: 156.88 })
		expect(await selectedIds(opened)).toEqual(['k'])
		const knot = opened.locator('[data-part="path-knot"]')
		await expect(knot).toHaveCount(1)
		expect(await pathPoints(opened, 'path-knot')).toEqual([[320, 230]])
		expect(await knot.evaluate((n) => n.tagName.toLowerCase())).toBe('rect')
		await expect(knot).toHaveAttribute('fill', '#fff')
		await expect(knot).toHaveAttribute('stroke', '#2f80ed')
		expect(await pathPoints(opened, 'path-control')).toEqual([
			[310, 150],
			[315, 190],
			[325, 270],
			[330, 310],
		])
	})

	test('An elbow or a straight connector shows no path handle', async ({ page }) => {
		const opened = await openShapes(page, [
			...rectsAB(),
			curveAB('k'),
			connector('e', { x: 300, y: 500 }, { x: 500, y: 600 }),
			connector('s', { x: 300, y: 700 }, { x: 500, y: 700 }, 'straight'),
		])
		// The curve shows them, then neither the elbow nor the straight connector shows a control
		// handle or an arm; the straight connector shows no point and no segment handle either (the
		// elbow shows its own, change `edit-orthogonal-connectors`).
		await click(opened, { x: 320, y: 230 })
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(2)
		for (const [id, at] of [
			['e', { x: 400, y: 500 }],
			['s', { x: 400, y: 700 }],
		] as const) {
			await click(opened, at)
			expect(await selectedIds(opened)).toEqual([id])
			await expect(opened.locator('[data-part="end-handle"]'), id).toHaveCount(2)
			await expect(opened.locator('[data-part="path-control"]'), id).toHaveCount(0)
			await expect(opened.locator('[data-part="path-arm"]'), id).toHaveCount(0)
		}
		await expect(opened.locator('[data-part="path-knot"]'), 's').toHaveCount(0)
		await expect(opened.locator('[data-part="path-segment"]'), 's').toHaveCount(0)
	})

	test('A connector selected with another shape shows no path handle', async ({ page }) => {
		const opened = await openCurveAB(page)
		await click(opened, { x: 320, y: 230 })
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(2)
		await opened.keyboard.down('Shift')
		await click(opened, { x: 180, y: 130 })
		await opened.keyboard.up('Shift')
		expect(await selectedIds(opened)).toEqual(['k', 'A'])
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(0)
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
	})

	test('A locked curve shows no path handle', async ({ page }) => {
		const locked = {
			...connector('l', { x: 300, y: 500 }, { x: 500, y: 600 }, 'curve'),
			locked: true,
		}
		const opened = await openShapes(page, [...rectsAB(), curveAB('k'), locked])
		// The unlocked curve shows them, then the locked one does not.
		await click(opened, { x: 320, y: 230 })
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(2)
		await click(opened, { x: 400, y: 550 })
		expect(await selectedIds(opened)).toEqual(['l'])
		await expect(opened.locator('[data-part="end-handle"]')).toHaveCount(2)
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(0)
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
	})

	test('The path handles hide while the label is open', async ({ page }) => {
		const opened = await openCurveAB(page)
		await click(opened, { x: 320, y: 230 })
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(2)
		const at = await toScreen(opened, { x: 320, y: 230 })
		await opened.mouse.dblclick(at.x, at.y)
		expect(await editingId(opened)).toBe('k')
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(0)
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
	})

	test('The path handles keep their size at every zoom', async ({ page }) => {
		const opened = await openCurveAB(page)
		const sizes: number[] = []
		for (const zoom of [0.5, 2]) {
			await setCamera(opened, { x: 0, y: 0, zoom })
			await click(opened, { x: 320, y: 230 })
			expect(await selectedIds(opened)).toEqual(['k'])
			const control = opened.locator('[data-part="path-control"]').first()
			await expect(control).toHaveCount(1)
			const box = await control.boundingBox()
			sizes.push(box?.width ?? 0)
			await click(opened, { x: 900, y: 100 })
		}
		expect(sizes[0]).toBeGreaterThan(0)
		expect(sizes[1]).toBeCloseTo(sizes[0] ?? 0, 1)
	})
})

/** The window of an opened file holding A and B joined by the right-angle connector `k`. */
async function openElbowAB(page: Page, waypoints?: P[]): Promise<Page> {
	return openShapes(page, [...rectsAB2(), elbowAB('k', waypoints)])
}

/** A point of the middle segment of the route from A to B, away from its middle and its ends. */
const ON_MIDDLE = { x: 330, y: 200 }

test.describe('A selected right-angle connector shows its points and segment handles', () => {
	test('An automatic right-angle route shows its elbows and segment handles', async ({ page }) => {
		const opened = await openElbowAB(page)
		await click(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(3)
		expect(await pathPoints(opened, 'path-segment')).toEqual([
			[295, 150],
			[330, 250],
			[365, 350],
		])
		expect(await pathPoints(opened, 'path-knot')).toEqual([
			[330, 150],
			[330, 350],
		])
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(0)
		await expect(opened.locator('[data-part="end-handle"]')).toHaveCount(2)
	})

	test('An edited right-angle route shows its inserted points', async ({ page }) => {
		const opened = await openElbowAB(page, [
			[330, 150],
			[330, 250],
			[330, 350],
		])
		await click(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(4)
		expect(await pathPoints(opened, 'path-knot')).toEqual([
			[330, 150],
			[330, 250],
			[330, 350],
		])
		expect(await pathPoints(opened, 'path-segment')).toEqual([
			[295, 150],
			[330, 200],
			[330, 300],
			[365, 350],
		])
	})

	test('The segment handles keep their size at every zoom', async ({ page }) => {
		const opened = await openElbowAB(page)
		const sizes: { w: number; h: number }[] = []
		for (const zoom of [0.5, 2]) {
			await setCamera(opened, { x: 0, y: 0, zoom })
			await click(opened, ON_MIDDLE)
			expect(await selectedIds(opened)).toEqual(['k'])
			const segment = opened.locator('[data-part="path-segment"]').first()
			await expect(segment).toHaveCount(1)
			const box = await segment.boundingBox()
			sizes.push({ w: box?.width ?? 0, h: box?.height ?? 0 })
			await click(opened, { x: 900, y: 100 })
		}
		expect(sizes[0]?.w).toBeGreaterThan(0)
		expect(sizes[1]?.w).toBeCloseTo(sizes[0]?.w ?? 0, 1)
		expect(sizes[1]?.h).toBeCloseTo(sizes[0]?.h ?? 0, 1)
	})

	test('The reminder appears with the handles of a right-angle connector', async ({ page }) => {
		const opened = await openElbowAB(page)
		const alt = (await isMac(opened)) ? 'Option' : 'Alt'
		await expect(opened.getByTestId('path-hint')).toHaveCount(0)
		await click(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		await expectHintAtBottom(opened)
		await expect(opened.getByTestId('path-hint')).toHaveText(
			`${alt}-click the line: add a point · ${alt}-Shift-click a point: remove it`,
		)
	})

	test('A press on the line away from the handles moves the selected right-angle connector', async ({
		page,
	}) => {
		const opened = await openShapes(page, [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })])
		await expectRoute(opened, 'k', [
			[300, 300],
			[500, 300],
			[500, 400],
		])
		await click(opened, { x: 340, y: 300 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(2)
		await drawFrom(opened, { x: 340, y: 300 }, { x: 440, y: 300 })
		const ends = await endsOf(opened, 'k')
		expect([round(ends.from.x), round(ends.from.y)]).toEqual([400, 300])
		expect([round(ends.to.x), round(ends.to.y)]).toEqual([600, 400])
		await expectRoute(opened, 'k', [
			[400, 300],
			[600, 300],
			[600, 400],
		])
		const k = (await readShape(opened, 'k')) as { connector?: { waypoints?: unknown } }
		expect(k.connector).not.toHaveProperty('waypoints')
	})

	test('A double click on a segment handle opens the label', async ({ page }) => {
		const opened = await openElbowAB(page)
		await click(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(3)
		const at = await toScreen(opened, { x: 330, y: 250 })
		await opened.mouse.dblclick(at.x, at.y)
		expect(await editingId(opened)).toBe('k')
		await expectRoute(opened, 'k', Z)
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(0)
	})

	test('The label wins over the segment handle it covers', async ({ page }) => {
		const opened = await openShapes(page, [
			...rectsAB2(),
			{ ...elbowAB('k'), text: '::center:: Yes' },
		])
		const label = opened.locator('[data-shape-id="k"] [data-part="label"]')
		await expect(label).toHaveCount(1)
		await click(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		/** The handle of the middle segment lies on it and outside the cut of the label. */
		const expectOutsideTheCut = async () => {
			const box = await label.boundingBox()
			if (!box) throw new Error('no label drawn')
			const field = await inDocument(opened, box)
			const middle = opened.locator('[data-part="path-segment"][data-index="1"]')
			await expect(middle).toHaveCount(1)
			const x = Number(await middle.getAttribute('data-x'))
			const y = Number(await middle.getAttribute('data-y'))
			expect(x).toBeCloseTo(330, 2)
			expect(y).toBeGreaterThanOrEqual(150)
			expect(y).toBeLessThanOrEqual(350)
			const inCut = y >= field.y - 4 && y <= field.y + field.h + 4
			expect(inCut, `handle at ${y}, label from ${field.y} to ${field.y + field.h}`).toBe(false)
		}
		await expectOutsideTheCut()
		await drawFrom(opened, { x: 330, y: 250 }, { x: 330, y: 310 })
		await expectRoute(opened, 'k', Z)
		const k = (await readShape(opened, 'k')) as { connector?: { labelAt?: number } }
		expect(k.connector?.labelAt ?? 0.5).toBeGreaterThan(0.5)
		await expectOutsideTheCut()
	})

	test('A right-angle connector selected with another shape shows no path handle', async ({
		page,
	}) => {
		const opened = await openElbowAB(page)
		await click(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		await click(opened, { x: 180, y: 130 }, { shift: true })
		expect(await selectedIds(opened)).toEqual(['k', 'A'])
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(0)
	})

	test('A locked right-angle connector shows no path handle', async ({ page }) => {
		const opened = await openShapes(page, [...rectsAB2(), { ...elbowAB('k'), locked: true }])
		await click(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="end-handle"]')).toHaveCount(2)
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(0)
	})
})

test.describe('Dragging an end of a selected connector detaches and attaches it', () => {
	test('A press on an end handle over an element drags the end of a right-angle connector', async ({
		page,
	}) => {
		const opened = await openElbowAB(page)
		await click(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(3)
		await drawFrom(opened, { x: 400, y: 350 }, { x: 400, y: 450 }, { release: false })
		const to = (await endsOf(opened, 'k')).to
		expect(to.x).toBeCloseTo(400, 0)
		expect(to.y).toBeCloseTo(450, 0)
		expect(await selectedIds(opened)).toEqual(['k'])
		await release(opened)
		expect(await selectedIds(opened)).toEqual(['k'])
		const b = await readShape(opened, 'B')
		expect([b.x, b.y]).toEqual([400, 300])
	})

	test('A press on an end handle over an element drags the end of a curve', async ({ page }) => {
		const opened = await openCurveAB(page, SPEC_PATH)
		await click(opened, { x: 289.77, y: 156.88 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await drawFrom(opened, { x: 380, y: 310 }, { x: 380, y: 410 }, { release: false })
		const to = (await endsOf(opened, 'k')).to
		expect(to.x).toBeCloseTo(380, 0)
		expect(to.y).toBeCloseTo(410, 0)
		expect(await selectedIds(opened)).toEqual(['k'])
		await release(opened)
		expect(await selectedIds(opened)).toEqual(['k'])
		const b = await readShape(opened, 'B')
		expect([b.x, b.y]).toEqual([380, 260])
	})
})

/** The route of the spec path, as pairs. */
const SPEC: P[] = [
	[260, 150],
	[310, 150],
	[315, 190],
	[320, 230],
	[325, 270],
	[330, 310],
	[380, 310],
]

/** A point of the first segment of the edited curve, away from its knot and its handles. */
const ON_FIRST = { x: 289.77, y: 156.88 }

/** The window of an opened file holding the edited curve from A to B, selected, magnet on. */
async function selectedEdited(page: Page): Promise<Page> {
	const opened = await openShapes(page, [...rectsAB(), curveAB('k', SPEC_PATH)], { snap: true })
	await click(opened, ON_FIRST)
	expect(await selectedIds(opened)).toEqual(['k'])
	await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(1)
	return opened
}

/** The route of `id` equals `expected`, each point within a hundredth. */
async function expectRouteNear(page: Page, id: string, expected: P[]): Promise<void> {
	const route = await readRoute(page, id)
	expect(route).toHaveLength(expected.length)
	for (const [i, [x, y]] of expected.entries()) {
		expect(Math.abs((route[i]?.x ?? 0) - x), `x of ${i}`).toBeLessThanOrEqual(0.01)
		expect(Math.abs((route[i]?.y ?? 0) - y), `y of ${i}`).toBeLessThanOrEqual(0.01)
	}
}

test.describe('Dragging a knot or a control handle reshapes the curve', () => {
	test('Dragging a knot moves it with its handles', async ({ page }) => {
		const opened = await selectedEdited(page)
		await drawFrom(opened, { x: 320, y: 230 }, { x: 420, y: 230 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[310, 150],
			[415, 190],
			[420, 230],
			[425, 270],
			[330, 310],
			[380, 310],
		])
		expect(await attachmentOf(opened, 'k', 'from')).toBe('A:right')
		expect(await attachmentOf(opened, 'k', 'to')).toBe('B:left')
	})

	test('Dragging the control handle of an automatic curve edits it', async ({ page }) => {
		const opened = await openCurveAB(page)
		await click(opened, { x: 320, y: 230 })
		await expect(opened.locator('[data-part="path-control"]')).toHaveCount(2)
		await drawFrom(opened, { x: 360, y: 150 }, { x: 360, y: 210 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[360, 210],
			[280, 310],
			[380, 310],
		])
		const s = await readShape(opened, 'k')
		await expect(line(opened, 'k')).toHaveAttribute(
			'd',
			`M ${260 - s.x} ${150 - s.y} C ${360 - s.x} ${210 - s.y} ${280 - s.x} ${310 - s.y} ${380 - s.x} ${310 - s.y}`,
		)
		expect((s as { connector?: { path?: unknown } }).connector?.path).toBeTruthy()
	})

	test('The route follows a knot during the drag', async ({ page }) => {
		const opened = await selectedEdited(page)
		await drawFrom(opened, { x: 320, y: 230 }, { x: 420, y: 230 }, { release: false })
		const route = await readRoute(opened, 'k')
		expect(route[3]).toEqual({ x: 420, y: 230 })
		const s = await readShape(opened, 'k')
		await expect(line(opened, 'k')).toHaveAttribute(
			'd',
			new RegExp(` ${420 - s.x} ${230 - s.y} C `),
		)
		await release(opened)
	})

	test('An end handle wins over a control handle on it', async ({ page }) => {
		const opened = await openCurveAB(page, { start: [3, 0], end: [-50, 0], knots: [] })
		// The point of the parameter one half of its one segment.
		await click(opened, { x: 302.38, y: 230 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await drawFrom(opened, { x: 260, y: 150 }, { x: 600, y: 500 })
		expect(await attachmentOf(opened, 'k', 'from')).toBe('free')
		const route = await readRoute(opened, 'k')
		expect(route[0]).toEqual({ x: 600, y: 500 })
		expect(route[1]).toEqual({ x: 603, y: 500 })
	})

	test('A press on a knot without moving changes nothing', async ({ page }) => {
		const opened = await selectedEdited(page)
		const before = await readHistory(opened)
		await click(opened, { x: 320, y: 230 })
		await expectRoute(opened, 'k', SPEC)
		expect(await selectedIds(opened)).toEqual(['k'])
		expect(await readHistory(opened)).toEqual(before)
	})

	test('Escape gives the curve back during a knot drag', async ({ page }) => {
		const opened = await selectedEdited(page)
		const before = await readHistory(opened)
		await drawFrom(opened, { x: 320, y: 230 }, { x: 420, y: 230 }, { release: false })
		expect((await readRoute(opened, 'k'))[3]).toEqual({ x: 420, y: 230 })
		await opened.keyboard.press('Escape')
		await release(opened)
		await expectRoute(opened, 'k', SPEC)
		expect(await readHistory(opened)).toEqual(before)
	})
})

test.describe('An interior knot is a smooth join', () => {
	test('Dragging a handle turns the opposite handle', async ({ page }) => {
		const opened = await selectedEdited(page)
		await drawFrom(opened, { x: 325, y: 270 }, { x: 365, y: 230 })
		await expectRouteNear(opened, 'k', [
			[260, 150],
			[310, 150],
			[279.69, 230],
			[320, 230],
			[365, 230],
			[330, 310],
			[380, 310],
		])
	})

	test('The end control handles turn nothing', async ({ page }) => {
		const opened = await selectedEdited(page)
		await drawFrom(opened, { x: 310, y: 150 }, { x: 310, y: 100 })
		await expectRoute(
			opened,
			'k',
			SPEC.map((p, i): P => (i === 1 ? [310, 100] : p)),
		)
	})
})

/** A click at a document point with Alt held, and Shift when `shift` is true. */
async function altClick(page: Page, at: { x: number; y: number }, shift = false): Promise<void> {
	await page.keyboard.down('Alt')
	if (shift) await page.keyboard.down('Shift')
	await click(page, at)
	if (shift) await page.keyboard.up('Shift')
	await page.keyboard.up('Alt')
}

test.describe('An Alt click on the line of the curve inserts a knot', () => {
	test('An Alt click inserts a knot without changing the curve', async ({ page }) => {
		const opened = await openCurveAB(page)
		await click(opened, { x: 320, y: 230 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await altClick(opened, { x: 320, y: 230 })
		await expectRouteNear(opened, 'k', SPEC)
		expect(await pathPoints(opened, 'path-knot')).toEqual([[320, 230]])
		expect(await selectedIds(opened)).toEqual(['k'])
	})

	test('A knot is inserted on the segment that was clicked', async ({ page }) => {
		const opened = await selectedEdited(page)
		await altClick(opened, { x: 333.13, y: 285 })
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(2)
		const knots = await pathPoints(opened, 'path-knot')
		expect(knots[0]).toEqual([320, 230])
		expect(Math.abs((knots[1]?.[0] ?? 0) - 333.13)).toBeLessThanOrEqual(0.01)
		expect(Math.abs((knots[1]?.[1] ?? 0) - 285)).toBeLessThanOrEqual(0.01)
	})
	test('An Alt click on an unselected connector only selects it', async ({ page }) => {
		const opened = await openCurveAB(page)
		await altClick(opened, { x: 320, y: 230 })
		expect(await selectedIds(opened)).toEqual(['k'])
		expect(await readRoute(opened, 'k')).toEqual(AUTO_ROUTE)
		expect(await readShapes(opened)).toHaveLength(3)
	})

	test('An Alt click on a straight connector inserts nothing', async ({ page }) => {
		const opened = await openShapes(page, [
			...rectsAB(),
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, 'straight'),
		])
		await click(opened, { x: 320, y: 230 })
		expect(await selectedIds(opened)).toEqual(['k'])
		const before = await readHistory(opened)
		await altClick(opened, { x: 320, y: 230 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[380, 310],
		])
		expect(await readHistory(opened)).toEqual(before)
	})

	test('An Alt click on a curve selected with another shape inserts nothing', async ({ page }) => {
		const opened = await openCurveAB(page)
		await click(opened, { x: 320, y: 230 })
		await click(opened, { x: 180, y: 130 }, { shift: true })
		expect(await selectedIds(opened)).toEqual(['k', 'A'])
		await altClick(opened, { x: 320, y: 230 })
		expect(await readRoute(opened, 'k')).toEqual(AUTO_ROUTE)
		expect(await selectedIds(opened)).toEqual(['k'])
	})
})

test.describe('An Alt Shift click on an interior knot removes it', () => {
	test('An Alt Shift click removes a knot', async ({ page }) => {
		const opened = await selectedEdited(page)
		await altClick(opened, { x: 320, y: 230 }, true)
		await expectRoute(opened, 'k', [
			[260, 150],
			[310, 150],
			[330, 310],
			[380, 310],
		])
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
		const k = (await readShape(opened, 'k')) as { connector?: { path?: unknown } }
		expect(k.connector?.path).toBeTruthy()
	})

	test('An Alt Shift click on the line removes nothing', async ({ page }) => {
		const opened = await selectedEdited(page)
		const before = await readHistory(opened)
		await altClick(opened, ON_FIRST, true)
		await expectRoute(opened, 'k', SPEC)
		expect(await readShapes(opened)).toHaveLength(3)
		expect(await readHistory(opened)).toEqual(before)
	})
})

test.describe('Path editing keeps the automatic curve and the other routes', () => {
	test('A straight connector stays one segment', async ({ page }) => {
		const opened = await openShapes(page, [
			rect('A', 100, 100),
			rect('B', 400, 300),
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, 'straight'),
		])
		await click(opened, { x: 330, y: 250 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await altClick(opened, { x: 330, y: 250 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[400, 350],
		])
	})
})

/** Each point of `route` moved by (`dx`, `dy`). */
const shiftedBy = (route: P[], dx: number, dy: number): P[] =>
	route.map(([x, y]): P => [x + dx, y + dy])

/** The route of the free edited curve of `freeEdited`. */
const FREE: P[] = [
	[300, 300],
	[350, 300],
	[375, 200],
	[400, 200],
	[425, 200],
	[450, 300],
	[500, 300],
]

test.describe('An edited curve keeps its attachments as its shapes move', () => {
	test('An attached shape carries its end and its end handle only', async ({ page }) => {
		const opened = await openShapes(page, [...rectsAB(), curveAB('k', SPEC_PATH)], { snap: false })
		await expectRoute(opened, 'k', SPEC)
		const want: P[] = [
			[260, 150],
			[310, 150],
			[315, 190],
			[320, 230],
			[325, 270],
			[330, 410],
			[380, 410],
		]
		await drawFrom(opened, { x: 500, y: 330 }, { x: 500, y: 430 }, { release: false })
		await expectRouteNear(opened, 'k', want)
		await release(opened)
		const b = await readShape(opened, 'B')
		expect([b.x, b.y]).toEqual([380, 360])
		await expectRouteNear(opened, 'k', want)
		expect((await endsOf(opened, 'k')).to.shape).toBe('B')
	})

	test('A moved edited curve carries its knots', async ({ page }) => {
		const opened = await openShapes(page, [freeEdited()], { snap: false })
		await click(opened, { x: 359.38, y: 250 })
		expect(await selectedIds(opened)).toEqual(['c'])
		await opened.keyboard.press('Shift+ArrowRight')
		await expectRouteNear(opened, 'c', shiftedBy(FREE, 10, 0))
	})

	test('The knots of a curve between members follow their Base', async ({ page }) => {
		const curve = connector(
			'k',
			{ shape: 'C1', anchor: 'right' },
			{ shape: 'C2', anchor: 'left' },
			'curve',
		)
		curve.connector.path = {
			start: [50, 0],
			end: [-50, 0],
			knots: [{ x: 375, y: 200, in: [-25, 0], out: [25, 0] }],
		}
		const opened = await openShapes(
			page,
			[
				base('B', 100, 100, 600, 400),
				bar('C1', 'B', 200, 250, 100, 44),
				bar('C2', 'B', 450, 250, 100, 44),
				curve,
			],
			{ snap: false },
		)
		const before: P[] = [
			[300, 272],
			[350, 272],
			[350, 200],
			[375, 200],
			[400, 200],
			[400, 272],
			[450, 272],
		]
		await expectRoute(opened, 'k', before)
		await drawFrom(opened, { x: 400, y: 450 }, { x: 500, y: 450 })
		const b = await readShape(opened, 'B')
		expect([b.x, b.y]).toEqual([200, 100])
		await expectRouteNear(opened, 'k', shiftedBy(before, 100, 0))
	})
})

const pathHint = (page: Page) => page.getByTestId('path-hint')

/** The reminder is shown at the bottom of the board, centred, and takes no pointer events. */
async function expectHintAtBottom(page: Page): Promise<void> {
	await expect(pathHint(page)).toBeVisible()
	const hint = await pathHint(page).boundingBox()
	const board = await page.getByTestId('board').boundingBox()
	if (!hint || !board) throw new Error('no reminder or no board')
	expect(hint.y).toBeGreaterThan(board.y + board.height / 2)
	expect(hint.y + hint.height).toBeLessThanOrEqual(board.y + board.height)
	expect(Math.abs(hint.x + hint.width / 2 - (board.x + board.width / 2))).toBeLessThanOrEqual(1)
	expect(await pathHint(page).evaluate((n) => getComputedStyle(n).pointerEvents)).toBe('none')
}

test.describe('A reminder of the path shortcuts is shown while a path is edited', () => {
	test('The reminder appears with the path handles', async ({ page }) => {
		const opened = await openCurveAB(page)
		test.skip(await isMac(opened), 'macOS names Option: see "The reminder names Option on macOS"')
		await expect(pathHint(opened)).toHaveCount(0)
		await click(opened, { x: 320, y: 230 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await expectHintAtBottom(opened)
		await expect(pathHint(opened)).toHaveText(
			'Alt-click the line: add a point · Alt-Shift-click a point: remove it',
		)
	})

	test('The reminder names Option on macOS', async ({ page }) => {
		const opened = await openCurveAB(page)
		test.skip(
			!(await isMac(opened)),
			'another system names Alt: see "The reminder appears with the path handles"',
		)
		await expect(pathHint(opened)).toHaveCount(0)
		await click(opened, { x: 320, y: 230 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await expectHintAtBottom(opened)
		await expect(pathHint(opened)).toHaveText(
			'Option-click the line: add a point · Option-Shift-click a point: remove it',
		)
	})

	test('The reminder goes with the path handles', async ({ page }) => {
		const opened = await openShapes(page, [
			...rectsAB(),
			curveAB('k'),
			connector('s', { x: 300, y: 700 }, { x: 500, y: 700 }, 'straight'),
		])
		await click(opened, { x: 320, y: 230 })
		await expect(pathHint(opened)).toBeVisible()
		await click(opened, { x: 900, y: 500 })
		expect(await selectedIds(opened)).toEqual([])
		await expect(pathHint(opened)).toHaveCount(0)
		// Another point of the curve: a second click on the same point would open its label.
		await click(opened, { x: 306.88, y: 175 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(pathHint(opened)).toBeVisible()
		await click(opened, { x: 400, y: 700 })
		expect(await selectedIds(opened)).toEqual(['s'])
		await expect(pathHint(opened)).toHaveCount(0)
	})
})

/** The window of an opened file holding A and B joined by the elbow `k`, selected, magnet on. */
async function selectedElbowAB(page: Page, waypoints?: P[], at = ON_MIDDLE): Promise<Page> {
	const opened = await openShapes(page, [...rectsAB2(), elbowAB('k', waypoints)], { snap: true })
	await click(opened, at)
	expect(await selectedIds(opened)).toEqual(['k'])
	await expect(opened.locator('[data-part="path-segment"]').first()).toBeVisible()
	return opened
}

test.describe('Dragging a segment of a right-angle connector moves it perpendicular to itself', () => {
	test('Dragging the middle segment moves it sideways', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		await drawFrom(opened, { x: 330, y: 250 }, { x: 370, y: 280 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[370, 150],
			[370, 350],
			[400, 350],
		])
		expect(await attachmentOf(opened, 'k', 'from')).toBe('A:right')
		expect(await attachmentOf(opened, 'k', 'to')).toBe('B:left')
	})

	test('A segment that meets an attached end gets a stub and a corner', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		await drawFrom(opened, { x: 365, y: 350 }, { x: 365, y: 380 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[330, 150],
			[330, 380],
			[380, 380],
			[380, 350],
			[400, 350],
		])
		expect(await attachmentOf(opened, 'k', 'to')).toBe('B:left')
	})

	test('Dragging the one segment of an aligned connector makes a detour', async ({ page }) => {
		const opened = await openShapes(page, [
			rect('A', 100, 100),
			rect('B', 400, 100),
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
		])
		await click(opened, { x: 300, y: 150 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(1)
		await drawFrom(opened, { x: 330, y: 150 }, { x: 330, y: 200 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[280, 150],
			[280, 200],
			[380, 200],
			[380, 150],
			[400, 150],
		])
	})

	test('A free end turns where it is', async ({ page }) => {
		const opened = await openShapes(page, [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })])
		await click(opened, { x: 340, y: 300 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-segment"]')).toHaveCount(2)
		await drawFrom(opened, { x: 400, y: 300 }, { x: 400, y: 350 })
		await expectRoute(opened, 'k', [
			[300, 300],
			[300, 350],
			[500, 350],
			[500, 400],
		])
		expect(await startOf(opened, 'k')).toEqual({ x: 300, y: 300 })
	})

	test('The route follows a segment during the drag', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		await drawFrom(opened, { x: 330, y: 250 }, { x: 370, y: 250 }, { release: false })
		const route = await readRoute(opened, 'k')
		expect(route).toContainEqual({ x: 370, y: 150 })
		expect(route).toContainEqual({ x: 370, y: 350 })
		const s = await readShape(opened, 'k')
		await expect(line(opened, 'k')).toHaveAttribute(
			'd',
			new RegExp(` L ${370 - s.x} ${150 - s.y} L ${370 - s.x} ${350 - s.y} `),
		)
		await release(opened)
	})

	test('Escape gives the route back during a segment drag', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		const before = await readHistory(opened)
		await drawFrom(opened, { x: 330, y: 250 }, { x: 370, y: 250 }, { release: false })
		expect(await readRoute(opened, 'k')).toContainEqual({ x: 370, y: 150 })
		await opened.keyboard.press('Escape')
		await release(opened)
		await expectRoute(opened, 'k', Z)
		expect(await readHistory(opened)).toEqual(before)
	})

	test('A press on a segment handle without moving changes nothing', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		const before = await readHistory(opened)
		await click(opened, { x: 330, y: 250 })
		await expectRoute(opened, 'k', Z)
		expect(await selectedIds(opened)).toEqual(['k'])
		expect(await readHistory(opened)).toEqual(before)
	})
})

test.describe('Dragging a point of a right-angle connector keeps the route orthogonal', () => {
	test('Dragging an elbow moves its two segments', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		await drawFrom(opened, { x: 330, y: 350 }, { x: 360, y: 380 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[360, 150],
			[360, 380],
			[380, 380],
			[380, 350],
			[400, 350],
		])
		expect(await attachmentOf(opened, 'k', 'from')).toBe('A:right')
		expect(await attachmentOf(opened, 'k', 'to')).toBe('B:left')
	})

	test('Moving an inserted point makes an orthogonal detour', async ({ page }) => {
		const opened = await selectedElbowAB(
			page,
			[
				[330, 150],
				[330, 250],
				[330, 350],
			],
			{ x: 330, y: 180 },
		)
		await drawFrom(opened, { x: 330, y: 250 }, { x: 300, y: 280 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[330, 150],
			[330, 280],
			[300, 280],
			[300, 350],
			[400, 350],
		])
		await expect(opened.locator('[data-part="path-knot"][data-x="300"][data-y="280"]')).toHaveCount(
			1,
		)
	})

	test('Escape gives the route back during a point drag', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		const before = await readHistory(opened)
		await drawFrom(opened, { x: 330, y: 350 }, { x: 330, y: 380 }, { release: false })
		expect(await readRoute(opened, 'k')).toContainEqual({ x: 330, y: 380 })
		await opened.keyboard.press('Escape')
		await release(opened)
		await expectRoute(opened, 'k', Z)
		expect(await readHistory(opened)).toEqual(before)
	})
})

test.describe('An Alt click on a segment of a right-angle connector inserts a point', () => {
	test('An Alt click inserts a point without changing the route', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		await altClick(opened, { x: 332, y: 220 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[330, 150],
			[330, 220],
			[330, 350],
			[400, 350],
		])
		await expect(opened.locator('[data-part="path-knot"][data-x="330"][data-y="220"]')).toHaveCount(
			1,
		)
		const s = await readShape(opened, 'k')
		await expect(line(opened, 'k')).toHaveAttribute(
			'd',
			`M ${260 - s.x} ${150 - s.y} L ${330 - s.x} ${150 - s.y} L ${330 - s.x} ${220 - s.y} L ${330 - s.x} ${350 - s.y} L ${400 - s.x} ${350 - s.y}`,
		)
		expect(await selectedIds(opened)).toEqual(['k'])
	})

	test('An Alt click on an unselected right-angle connector only selects it', async ({ page }) => {
		const opened = await openElbowAB(page)
		await altClick(opened, ON_MIDDLE)
		expect(await selectedIds(opened)).toEqual(['k'])
		expect(await readRoute(opened, 'k')).toEqual(ELBOW_AB)
		expect(await readShapes(opened)).toHaveLength(3)
	})

	test('An Alt click on a right-angle connector selected with another shape inserts nothing', async ({
		page,
	}) => {
		const opened = await openElbowAB(page)
		await click(opened, ON_MIDDLE)
		await click(opened, { x: 180, y: 130 }, { shift: true })
		expect(await selectedIds(opened)).toEqual(['k', 'A'])
		await altClick(opened, ON_MIDDLE)
		expect(await readRoute(opened, 'k')).toEqual(ELBOW_AB)
		expect(await selectedIds(opened)).toEqual(['k'])
	})
})

test.describe('An Alt Shift click on a point of a right-angle connector removes it', () => {
	test('Removing an inserted point gives the former route back', async ({ page }) => {
		const opened = await selectedElbowAB(
			page,
			[
				[330, 150],
				[330, 220],
				[330, 350],
			],
			{ x: 330, y: 180 },
		)
		await altClick(opened, { x: 330, y: 220 }, true)
		await expectRoute(opened, 'k', Z)
	})

	test('Removing a moved point joins its neighbours orthogonally', async ({ page }) => {
		const opened = await selectedElbowAB(
			page,
			[
				[330, 150],
				[330, 280],
				[300, 280],
				[300, 350],
			],
			{ x: 330, y: 180 },
		)
		await altClick(opened, { x: 300, y: 280 }, true)
		await expectRoute(opened, 'k', Z)
	})

	test('Removing a point keeps the points the user inserted', async ({ page }) => {
		const opened = await selectedElbowAB(
			page,
			[
				[330, 150],
				[330, 200],
				[330, 300],
				[330, 350],
			],
			{ x: 330, y: 180 },
		)
		await altClick(opened, { x: 330, y: 200 }, true)
		await expectRoute(opened, 'k', [
			[260, 150],
			[330, 150],
			[330, 300],
			[330, 350],
			[400, 350],
		])
		await expect(opened.locator('[data-part="path-knot"][data-x="330"][data-y="300"]')).toHaveCount(
			1,
		)
	})

	test('Removing an elbow next to an attached end keeps its direction', async ({ page }) => {
		const opened = await selectedElbowAB(page)
		await altClick(opened, { x: 330, y: 150 }, true)
		await expectRoute(opened, 'k', [
			[260, 150],
			[280, 150],
			[280, 350],
			[400, 350],
		])
		expect(await attachmentOf(opened, 'k', 'from')).toBe('A:right')
	})

	test('An Alt Shift click on the line of a right-angle connector removes nothing', async ({
		page,
	}) => {
		const opened = await selectedElbowAB(page)
		const before = await readHistory(opened)
		await altClick(opened, ON_MIDDLE, true)
		await expectRoute(opened, 'k', Z)
		expect(await readShapes(opened)).toHaveLength(3)
		expect(await readHistory(opened)).toEqual(before)
	})
})

/** The manual route of the scenarios of the attachments, between A and B. */
const EDITED_AB: P[] = [
	[260, 150],
	[370, 150],
	[370, 350],
	[400, 350],
]

test.describe('An edited right-angle route keeps its attachments as its shapes move', () => {
	test('An attached shape carries its end and the point next to it', async ({ page }) => {
		const opened = await openShapes(
			page,
			[
				...rectsAB2(),
				elbowAB('k', [
					[370, 150],
					[370, 350],
				]),
			],
			{ snap: false },
		)
		await expectRoute(opened, 'k', EDITED_AB)
		const want: P[] = [
			[260, 150],
			[370, 150],
			[370, 450],
			[400, 450],
		]
		await drawFrom(opened, { x: 500, y: 380 }, { x: 500, y: 480 }, { release: false })
		await expectRoute(opened, 'k', want)
		await release(opened)
		const b = await readShape(opened, 'B')
		expect([b.x, b.y]).toEqual([400, 400])
		await expectRoute(opened, 'k', want)
		expect(await attachmentOf(opened, 'k', 'to')).toBe('B:left')
	})

	test('A point inserted next to an attached end keeps the route at right angles when the shape moves', async ({
		page,
	}) => {
		const opened = await openShapes(
			page,
			[
				...rectsAB2(),
				elbowAB('k', [
					[300, 150],
					[330, 150],
					[330, 350],
				]),
			],
			{ snap: false },
		)
		await drawFrom(opened, { x: 180, y: 130 }, { x: 180, y: 160 })
		const a = await readShape(opened, 'A')
		expect([a.x, a.y]).toEqual([100, 130])
		await expectRoute(opened, 'k', [
			[260, 180],
			[300, 180],
			[330, 180],
			[330, 350],
			[400, 350],
		])
		expect(await attachmentOf(opened, 'k', 'from')).toBe('A:right')
	})

	test('An end moved to another anchor keeps leaving along its direction', async ({ page }) => {
		const opened = await selectedElbowAB(
			page,
			[
				[370, 150],
				[370, 350],
			],
			{ x: 300, y: 150 },
		)
		await drawFrom(opened, { x: 400, y: 350 }, { x: 480, y: 300 })
		await expectRoute(opened, 'k', [
			[260, 150],
			[370, 150],
			[370, 280],
			[480, 280],
			[480, 300],
		])
		expect(await attachmentOf(opened, 'k', 'to')).toBe('B:top')
	})

	test('A moved edited right-angle route carries its points', async ({ page }) => {
		const opened = await openShapes(page, [freeU()], { snap: false })
		await click(opened, { x: 300, y: 270 })
		expect(await selectedIds(opened)).toEqual(['c'])
		await opened.keyboard.press('Shift+ArrowRight')
		await expectRoute(opened, 'c', shiftedBy(FREE_U, 10, 0))
	})

	test('The points of a right-angle route between members follow their Base', async ({ page }) => {
		const elbow = connector('k', { shape: 'C1', anchor: 'right' }, { shape: 'C2', anchor: 'left' })
		elbow.connector.waypoints = [[375, 272]]
		const opened = await openShapes(
			page,
			[
				base('B', 100, 100, 600, 400),
				bar('C1', 'B', 200, 250, 100, 44),
				bar('C2', 'B', 450, 250, 100, 44),
				elbow,
			],
			{ snap: false },
		)
		const before: P[] = [
			[300, 272],
			[375, 272],
			[450, 272],
		]
		await expectRoute(opened, 'k', before)
		await drawFrom(opened, { x: 400, y: 450 }, { x: 500, y: 450 })
		const b = await readShape(opened, 'B')
		expect([b.x, b.y]).toEqual([200, 100])
		await expectRoute(opened, 'k', shiftedBy(before, 100, 0))
	})
})
