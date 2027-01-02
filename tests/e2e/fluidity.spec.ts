import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { PerfStats } from '../../apps/editor/src/app/board/gateway'
import type { Document, Shape, ShapeDef } from '../../apps/editor/src/core-pkg/board'
import {
	baselineDocument,
	click,
	connector,
	leftOf,
	moveTo,
	openEditor,
	openPanel,
	type Pt,
	postIt,
	press,
	readCamera,
	readDocument,
	readShape,
	readShapes,
	release,
	seed,
	seedAsset,
	selectedIds,
	setCamera,
	sha256,
	slideRows,
	wheel,
	words,
} from './helpers'
import { pngOf } from './helpers/images'

/**
 * `board-core` / Interaction stays fluid at baseline size. Figures are attached to the report and
 * printed; thresholds are the ones of the spec. Run alone in a project of their own (see the
 * Playwright configuration), so that other workers do not take part in the measure.
 */
const MOVE_P95_MS = 8
const FRAME_TOLERANCE = 1.1
const MOVES = 120

function sorted(a: number[]): number[] {
	return [...a].sort((x, y) => x - y)
}
function median(a: number[]): number {
	return sorted(a)[Math.floor(a.length / 2)] ?? Number.NaN
}
function percentile(a: number[], p: number): number {
	const s = sorted(a)
	return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)] ?? Number.NaN
}

async function startPerf(page: Page): Promise<void> {
	await page.evaluate(() => window.__e2e?.perf.start())
}
async function stopPerf(page: Page): Promise<PerfStats> {
	const stats = await page.evaluate(() => window.__e2e?.perf.stop())
	return stats ?? { moves: [], handles: [], draws: [], frames: [] }
}

/** Median frame interval of an idle page, the reference refresh interval. */
async function idleFrame(page: Page): Promise<number> {
	await startPerf(page)
	await page.waitForTimeout(600)
	return median((await stopPerf(page)).frames)
}

/**
 * The baseline with Crews and Forums mixed in (unfix-shapes-icon-toolbar): every third member of
 * a Base is a Governance Crew, a Market Forum or a Capability Crew instead of a plain bar, so that
 * the pictograms and the new definitions are part of what the page draws and the core tests.
 */
const MIXED = ['crewGovernance', 'forumMarket', 'crewCapability']

function mixedBaseline(): Document {
	const doc = baselineDocument()
	let n = 0
	doc.shapes = doc.shapes.map((s) =>
		s.parent && n++ % 3 === 0
			? { ...s, kind: MIXED[((n / 3) % MIXED.length) | 0] ?? 'crewGovernance' }
			: s,
	)
	return doc
}

/** The picture every image and card of `everyKindBaseline` shows: an opaque PNG of 40 by 20. */
const PICTURE = new Uint8Array(pngOf(40, 20))

/**
 * The baseline in which every kind of the table casts its shadow (`shape-shadows`, "The shadows
 * keep the board fluid"): the 10 Bases, of the four types in turn and half of them filled, keep their place and their 19 members
 * each, and the members take in turn every kind of the table that is not a Base nor the legend
 * (Turfs, the seven Crews, the Forums, the avatars, the stars, the badge, the team stamps, the
 * Post-it, the free text holding a word, the image and the card showing a seeded picture), at the
 * default size of the kind scaled into 80 by 40. A Post-it can have no parent: it lies on its Base
 * without belonging to it. One legend lies outside the Bases.
 */
function everyKindBaseline(definitions: readonly ShapeDef[]): Document {
	const doc = baselineDocument()
	const isBase = (d: ShapeDef) => d.marker !== undefined
	const kinds = definitions.filter((d) => !isBase(d) && !d.layout)
	const types = definitions.filter(isBase)
	const asset = sha256(PICTURE)
	let n = 0
	let bases = 0
	doc.shapes = doc.shapes.map((s): Shape => {
		if (!s.parent) {
			const kind = (types[bases % types.length] as ShapeDef).key
			return bases++ % 2 === 0 ? { ...s, kind, fill: '#d4d4d4' } : { ...s, kind }
		}
		const def = kinds[n++ % kinds.length] as ShapeDef
		const k = Math.min(80 / def.defaultSize.w, 40 / def.defaultSize.h, 1)
		const shape: Shape = { ...s, kind: def.key, w: def.defaultSize.w * k, h: def.defaultSize.h * k }
		if (def.image) shape.asset = asset
		if (def.key === 'text') shape.text = 'Plan'
		if (!def.role.contained) delete shape.parent
		return shape
	})
	const legend = definitions.find((d) => d.layout)
	if (legend) doc.shapes.push({ id: 'LG', kind: legend.key, x: 1700, y: 100, w: 300, h: 84 })
	return doc
}

/** The four free shapes of `shapes`, and their default sizes. */
const FREE_SHAPES = [
	{ kind: 'shapeOval', w: 160, h: 100 },
	{ kind: 'shapeRect', w: 160, h: 100 },
	{ kind: 'shapeDiamond', w: 140, h: 100 },
	{ kind: 'shapeTriangle', w: 120, h: 104 },
]

/**
 * The baseline with the free shapes of `shapes` among the members (`shapes`, "The free shapes keep
 * the board fluid"): every other member of a Base is an oval, a rectangle, a diamond or a triangle
 * in turn, holding a word, at its default size scaled into 80 by 40; the shadows switch is on.
 */
function shapesBaseline(): Document {
	const doc = baselineDocument()
	let n = 0
	doc.shapes = doc.shapes.map((s): Shape => {
		if (!s.parent || n++ % 2 !== 0) return s
		const free = FREE_SHAPES[((n - 1) / 2) % FREE_SHAPES.length] ?? {
			kind: 'shapeRect',
			w: 160,
			h: 100,
		}
		const k = Math.min(80 / free.w, 40 / free.h, 1)
		return { ...s, kind: free.kind, w: free.w * k, h: free.h * k, text: '::center:: Plan' }
	})
	doc.settings = { ...doc.settings, shadows: true } as Document['settings']
	return doc
}

async function prepare(page: Page, doc: Document = mixedBaseline()): Promise<void> {
	await openEditor(page)
	await seed(page, doc)
	await setCamera(page, { x: 0, y: 0, zoom: 0.6 })
	await page.waitForTimeout(300)
}

function report(
	label: string,
	idle: number,
	stats: PerfStats,
	testInfo: import('@playwright/test').TestInfo,
) {
	const figures = {
		scenario: label,
		project: testInfo.project.name,
		idleFrameMs: idle,
		frameMedianMs: median(stats.frames),
		frames: stats.frames.length,
		moveEvents: stats.moves.length,
		moveP50Ms: median(stats.moves),
		moveP95Ms: percentile(stats.moves, 0.95),
		moveMaxMs: Math.max(0, ...stats.moves),
		handleP50Ms: median(stats.handles),
		handleP95Ms: percentile(stats.handles, 0.95),
		drawP50Ms: median(stats.draws),
		drawP95Ms: percentile(stats.draws, 0.95),
	}
	console.log(JSON.stringify(figures))
	return testInfo.attach('figures', {
		body: JSON.stringify(figures, null, 2),
		contentType: 'application/json',
	})
}

test.describe('Interaction stays fluid at baseline size', () => {
	test('Free drag at baseline size', async ({ page }, testInfo) => {
		await prepare(page)
		const idle = await idleFrame(page)
		const start = leftOf(await readShape(page, 'D'))
		await startPerf(page)
		await press(page, start)
		// 120 moves on a circle of radius 40: always inside the 120 units of free space.
		for (let i = 1; i <= MOVES; i++) {
			const a = (i / MOVES) * Math.PI * 2
			const to: Pt = { x: start.x + 40 * Math.sin(a), y: start.y + 40 * (1 - Math.cos(a)) }
			await moveTo(page, to, 1)
		}
		await release(page)
		const stats = await stopPerf(page)
		await report('free drag', idle, stats, testInfo)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})

	test('Drag against an obstacle at baseline size', async ({ page }, testInfo) => {
		await prepare(page)
		const idle = await idleFrame(page)
		const start = leftOf(await readShape(page, 'D'))
		await startPerf(page)
		await press(page, start)
		// 120 moves to the right: contact with E after about 120 units of the 300 requested.
		for (let i = 1; i <= MOVES; i++)
			await moveTo(page, { x: start.x + (300 * i) / MOVES, y: start.y }, 1)
		const stopped = await readShape(page, 'D')
		await release(page)
		const stats = await stopPerf(page)
		await report('drag against an obstacle', idle, stats, testInfo)
		// It really was stopped for most of the gesture.
		expect(stopped.x).toBeLessThan(start.x + 300 - 100)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})

	test('Camera zoom at baseline size', async ({ page }, testInfo) => {
		await prepare(page)
		const idle = await idleFrame(page)
		await startPerf(page)
		for (let i = 0; i < 20; i++) {
			await wheel(page, { x: 600, y: 300 }, { y: i < 10 ? -100 : 100 }, { ctrl: true })
		}
		const stats = await stopPerf(page)
		await report('camera zoom', idle, stats, testInfo)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})

	test('Resize of a shape with text at baseline size', async ({ page }, testInfo) => {
		await prepare(page)
		const doc = mixedBaseline()
		// A post-it with a paragraph of 200 words, below the Bases (and on the screen, now that the
		// palette takes a column), resized by its corner: each
		// move measures the text at the new width and hands the measure back to the core.
		doc.shapes.push(postIt('PT', 1000, 700, 300, 400, words(200)))
		await seed(page, doc)
		await setCamera(page, { x: 0, y: 0, zoom: 0.6 })
		await page.waitForTimeout(300)
		await click(page, { x: 1150, y: 900 })
		const idle = await idleFrame(page)
		await startPerf(page)
		await press(page, { x: 1300, y: 1100 })
		for (let i = 1; i <= MOVES; i++)
			await moveTo(page, { x: 1300 + (250 * i) / MOVES, y: 1100 + (200 * i) / MOVES }, 1)
		const grown = await readShape(page, 'PT')
		await release(page)
		const stats = await stopPerf(page)
		await report('resize of a shape with text', idle, stats, testInfo)
		expect(grown.w).toBeGreaterThan(500)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})

	test('Resize of a member against an obstacle at baseline size', async ({ page }, testInfo) => {
		const doc = mixedBaseline()
		// A Platform Crew in Base D, grown to the right toward Base E: it stops at contact for most
		// of the gesture, and every move tests it against the parts of the other nine Bases.
		doc.shapes.push({ id: 'RC', kind: 'crewPlatform', parent: 'D', x: 160, y: 190, w: 100, h: 40 })
		await prepare(page, doc)
		await click(page, { x: 200, y: 210 })
		const idle = await idleFrame(page)
		await startPerf(page)
		await press(page, { x: 260, y: 210 })
		for (let i = 1; i <= MOVES; i++) await moveTo(page, { x: 260 + (300 * i) / MOVES, y: 210 }, 1)
		const stopped = await readShape(page, 'RC')
		await release(page)
		const stats = await stopPerf(page)
		await report('resize of a member against an obstacle', idle, stats, testInfo)
		// Base E starts at x = 420: the Crew really was stopped, a good way short of 560.
		expect(stopped.x + stopped.w).toBeLessThan(430)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})

	// Disabled on purpose (owner decision, 2026-10-25): the lasso is to be reworked in a later change,
	// so its pointer-move budget is not enforced meanwhile. See docs/open-questions.md, "Deferred".
	// Enable it again (test.fixme -> test) when the lasso is redone.
	test.fixme('Lasso at baseline size', async ({ page }, testInfo) => {
		await prepare(page)
		const idle = await idleFrame(page)
		await startPerf(page)
		await page.keyboard.down('Control')
		// An empty point below the Bases; a spiral of 400 points that sweeps over the whole layout,
		// so that the selection changes while the region grows (clipboard design D8).
		const center: Pt = { x: 900, y: 420 }
		const first: Pt = { x: 40, y: 800 }
		await press(page, first)
		const POINTS = 400
		for (let i = 1; i <= POINTS; i++) {
			const t = i / POINTS
			const a = t * Math.PI * 6
			const r = 100 + 900 * t
			await moveTo(page, { x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) * 0.5 }, 1)
		}
		await release(page)
		await page.keyboard.up('Control')
		const stats = await stopPerf(page)
		await report('lasso of 400 points', idle, stats, testInfo)
		expect(stats.moves.length).toBeGreaterThanOrEqual(POINTS)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})
})

test.describe('The shadows keep the board fluid', () => {
	test('Free drag with every shadow at baseline size', async ({ page }, testInfo) => {
		await openEditor(page)
		const definitions = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const doc = everyKindBaseline(definitions)
		await seed(page, doc)
		// The picture is seeded after the document (a seed resets the assets), and the page is left
		// and entered again so that every image and card is drawn from it.
		await seedAsset(page, 'image/png', PICTURE)
		await page.evaluate(() => {
			const hook = window.__e2e
			if (!hook) return
			const first = hook.pages().current
			hook.createPage()
			hook.switchPage(first)
		})
		await setCamera(page, { x: 0, y: 0, zoom: 0.6 })
		await page.waitForTimeout(300)
		// Every kind of the table is drawn, with the shadows switch on. A frame is drawn by the frame
		// layer, not as a shape (spec `frames`, "A frame is a discreet marker drawn only while editing").
		const drawn = await page.evaluate(() => [
			...[...document.querySelectorAll('[data-shape-id]')].map((n) => n.getAttribute('data-kind')),
			...[...document.querySelectorAll('[data-part="frame"]')].map(() => 'frame'),
		])
		expect(new Set(drawn)).toEqual(new Set(definitions.map((d) => d.key)))
		expect((await readDocument(page)).settings?.shadows ?? true).toBe(true)
		await expect(page.locator('[data-part="picture"][data-state="loaded"]').first()).toBeVisible()
		const idle = await idleFrame(page)
		const start = leftOf(await readShape(page, 'D'))
		await startPerf(page)
		await press(page, start)
		for (let i = 1; i <= MOVES; i++) {
			const a = (i / MOVES) * Math.PI * 2
			const to: Pt = { x: start.x + 40 * Math.sin(a), y: start.y + 40 * (1 - Math.cos(a)) }
			await moveTo(page, to, 1)
		}
		await release(page)
		const stats = await stopPerf(page)
		await report('free drag with every shadow', idle, stats, testInfo)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})
})

test.describe('The free shapes keep the board fluid', () => {
	test('Free drag with free shapes at baseline size', async ({ page }, testInfo) => {
		await prepare(page, shapesBaseline())
		const kinds = new Set((await readShapes(page)).map((s) => s.kind))
		for (const { kind } of FREE_SHAPES) expect(kinds.has(kind), kind).toBe(true)
		const idle = await idleFrame(page)
		const start = leftOf(await readShape(page, 'D'))
		await startPerf(page)
		await press(page, start)
		for (let i = 1; i <= MOVES; i++) {
			const a = (i / MOVES) * Math.PI * 2
			const to: Pt = { x: start.x + 40 * Math.sin(a), y: start.y + 40 * (1 - Math.cos(a)) }
			await moveTo(page, to, 1)
		}
		await release(page)
		const stats = await stopPerf(page)
		await report('free drag with free shapes', idle, stats, testInfo)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})

	test('Drawing a shape at baseline size', async ({ page }, testInfo) => {
		await prepare(page, shapesBaseline())
		const before = (await readShapes(page)).length
		const idle = await idleFrame(page)
		await page.getByTestId('palette-shapeRect').click()
		// An empty point below the Bases; the second half of the moves with Shift held.
		const start: Pt = { x: 40, y: 800 }
		await startPerf(page)
		await press(page, start)
		for (let i = 1; i <= MOVES; i++) {
			if (i === MOVES / 2 + 1) await page.keyboard.down('Shift')
			await moveTo(page, { x: start.x + (400 * i) / MOVES, y: start.y + (150 * i) / MOVES }, 1)
		}
		await release(page)
		await page.keyboard.up('Shift')
		const stats = await stopPerf(page)
		await report('drawing a shape', idle, stats, testInfo)
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(before + 1)
		// Shift held at the end: the rectangle is a square.
		const drawn = shapes.at(-1)
		expect(drawn?.kind).toBe('shapeRect')
		expect(drawn?.w).toBeCloseTo(drawn?.h ?? 0, 6)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})
})

/**
 * The baseline document with 50 elbow connectors (change `connectors-model`, design D18): 20 on
 * the dragged Base D — ten between its members, ten from its members to the members of Base E —
 * and 30 among the members of the nine other Bases.
 */
function connectorsBaseline(): Document {
	const doc = baselineDocument()
	const names = ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M']
	const link = (id: string, from: string, to: string) =>
		connector(id, { shape: from, anchor: 'right' }, { shape: to, anchor: 'left' })
	for (let i = 0; i < 10; i++) {
		doc.shapes.push(link(`kd${i}`, `D-m${i}`, `D-m${i + 9}`))
		doc.shapes.push(link(`ke${i}`, `D-m${i}`, `E-m${i}`))
	}
	for (let j = 0; j < 30; j++) {
		const a = names[1 + (j % 9)] ?? 'E'
		const b = names[1 + ((j + 1) % 9)] ?? 'F'
		doc.shapes.push(link(`ko${j}`, `${a}-m${j % 19}`, `${b}-m${(j + 3) % 19}`))
	}
	return doc
}

test.describe('Connectors keep the board fluid', () => {
	test('Free drag with connectors at baseline size', async ({ page }, testInfo) => {
		await prepare(page, connectorsBaseline())
		const joints = (await readShapes(page)).filter((s) => s.kind === 'connector')
		expect(joints).toHaveLength(50)
		const route = async () =>
			((await readShape(page, 'ke0')) as Shape & { connector?: { points: [number, number][] } })
				.connector?.points
		const before = await route()
		const idle = await idleFrame(page)
		const start = leftOf(await readShape(page, 'D'))
		await startPerf(page)
		await press(page, start)
		for (let i = 1; i <= MOVES; i++) {
			const a = (i / MOVES) * Math.PI * 2
			const to: Pt = { x: start.x + 40 * Math.sin(a), y: start.y + 40 * (1 - Math.cos(a)) }
			await moveTo(page, to, 1)
			// Every attached connector follows the Base at each move.
			if (i === MOVES / 4) expect(await route()).not.toEqual(before)
		}
		await release(page)
		const stats = await stopPerf(page)
		await report('free drag with connectors', idle, stats, testInfo)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})
})

test.describe('Drawing a connector keeps the board fluid', () => {
	test('Drawing a connector across the baseline document', async ({ page }, testInfo) => {
		await prepare(page, connectorsBaseline())
		expect((await readShapes(page)).filter((s) => s.kind === 'connector')).toHaveLength(50)
		// A Crew bar of the first Base, selected alone by a click on a point no connector crosses;
		// its right connection handle is 14 screen pixels outside the middle of its right side.
		let bar = await readShape(page, 'D-m0')
		for (let i = 0; i < 19; i++) {
			bar = await readShape(page, `D-m${i}`)
			await page.waitForTimeout(500)
			await click(page, { x: bar.x + bar.w / 2, y: bar.y + bar.h / 2 })
			if ((await selectedIds(page))[0] === bar.id) break
		}
		expect(await selectedIds(page)).toEqual([bar.id])
		const camera = await readCamera(page)
		const start: Pt = { x: bar.x + bar.w + 14 / camera.zoom, y: bar.y + bar.h / 2 }
		const idle = await idleFrame(page)
		let lit = 0
		await startPerf(page)
		await press(page, start)
		for (let i = 1; i <= MOVES; i++) {
			// Across the other Bases of the first row and their members.
			const to: Pt = { x: start.x + (1300 * i) / MOVES, y: start.y + 60 * Math.sin(i / 6) }
			await moveTo(page, to, 1)
			if (i % 20 === 0) lit += await page.locator('[data-part="connection-handle"]').count()
		}
		await release(page)
		const stats = await stopPerf(page)
		await report('drawing a connector', idle, stats, testInfo)
		expect(lit, 'connection handles lit during the moves').toBeGreaterThan(0)
		expect((await readShapes(page)).filter((s) => s.kind === 'connector')).toHaveLength(51)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})
})

/**
 * The mixed baseline and 40 frames of 1280 by 720 tiled over it (change `frames`, design D17): eight
 * columns and five rows, 1400 by 800 apart, behind every shape.
 */
function framesBaseline(): Document {
	const doc = mixedBaseline()
	const frames: Shape[] = []
	for (let i = 0; i < 40; i++) {
		frames.push({
			id: `frame-b${i}`,
			kind: 'frame',
			x: (i % 8) * 1400 - 200,
			y: Math.floor(i / 8) * 800 - 200,
			w: 1280,
			h: 720,
			name: `Frame ${i + 1}`,
		})
	}
	doc.shapes = [...frames, ...doc.shapes]
	return doc
}

test.describe('Frames keep the board fluid', () => {
	const frameCount = async (page: Page) =>
		(await readShapes(page)).filter((s) => s.kind === 'frame').length

	test('Dragging a shape across a page of many frames', async ({ page }, testInfo) => {
		await prepare(page, framesBaseline())
		expect(await frameCount(page)).toBe(40)
		const idle = await idleFrame(page)
		const start = leftOf(await readShape(page, 'D'))
		await startPerf(page)
		await press(page, start)
		for (let i = 1; i <= MOVES; i++) {
			const a = (i / MOVES) * Math.PI * 2
			const to: Pt = { x: start.x + 40 * Math.sin(a), y: start.y + 40 * (1 - Math.cos(a)) }
			await moveTo(page, to, 1)
		}
		await release(page)
		const stats = await stopPerf(page)
		await report('dragging a shape across many frames', idle, stats, testInfo)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})

	test('Drawing a frame on a page of many frames', async ({ page }, testInfo) => {
		await prepare(page, framesBaseline())
		expect(await frameCount(page)).toBe(40)
		const idle = await idleFrame(page)
		await page.getByTestId('palette-frame').click()
		const start: Pt = { x: 40, y: 800 }
		await startPerf(page)
		await press(page, start)
		for (let i = 1; i <= MOVES; i++) {
			await moveTo(page, { x: start.x + (400 * i) / MOVES, y: start.y + (150 * i) / MOVES }, 1)
		}
		await release(page)
		const stats = await stopPerf(page)
		await report('drawing a frame on many frames', idle, stats, testInfo)
		expect(await frameCount(page)).toBe(41)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})
})

test.describe('The panel keeps the board fluid', () => {
	test('Dragging a shape with the panel open on many slides', async ({ page }, testInfo) => {
		await prepare(page, framesBaseline())
		await openPanel(page)
		await expect(slideRows(page)).toHaveCount(40)
		const idle = await idleFrame(page)
		const start = leftOf(await readShape(page, 'D'))
		await startPerf(page)
		await press(page, start)
		for (let i = 1; i <= MOVES; i++) {
			const a = (i / MOVES) * Math.PI * 2
			const to: Pt = { x: start.x + 40 * Math.sin(a), y: start.y + 40 * (1 - Math.cos(a)) }
			await moveTo(page, to, 1)
		}
		await release(page)
		const stats = await stopPerf(page)
		await report('dragging a shape with the panel open on many slides', idle, stats, testInfo)
		await expect(slideRows(page)).toHaveCount(40)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(MOVE_P95_MS)
		expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
	})
})
