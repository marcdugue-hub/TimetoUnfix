import type { Page, TestInfo } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { PerfStats } from '../src/app/board/gateway'
import {
	baselineDocument,
	click,
	leftOf,
	moveTo,
	openEditor,
	type Pt,
	postIt,
	press,
	readShape,
	release,
	seed,
	setCamera,
	wheel,
	words,
} from './helpers'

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
 * The frame interval is held to the spec everywhere except WebKit on a CI runner: there the
 * browser renders in software on a shared machine and frames take 75 ms against 16 ms idle even
 * though the core handles each move in 1 ms (found by CI, core-spike). The handling-time limit,
 * which is what the core and the boundary control, is asserted everywhere.
 */
function expectFramesFluid(testInfo: TestInfo, stats: PerfStats, idle: number): void {
	if (process.env.CI && testInfo.project.name.startsWith('webkit')) return
	expect(median(stats.frames)).toBeLessThanOrEqual(idle * FRAME_TOLERANCE)
}

/**
 * The handling-time limit of a resize of a shape with text, which measures the text at every move
 * (rich-post-it, design D4). It is the limit of the spec everywhere except WebKit on a CI runner,
 * where that layout, done in software on a shared machine, takes about 11 ms at p95 (3 to 4 ms on
 * a development machine): twice that of the other scenarios there. Decided by the owner on
 * 2026-10-20 (decision 0013). The core and the boundary still take under 1 ms of it.
 */
const TEXT_RESIZE_CI_WEBKIT_P95_MS = 16

function textResizeLimit(testInfo: TestInfo): number {
	return process.env.CI && testInfo.project.name.startsWith('webkit')
		? TEXT_RESIZE_CI_WEBKIT_P95_MS
		: MOVE_P95_MS
}

async function prepare(page: Page): Promise<void> {
	await openEditor(page)
	await seed(page, baselineDocument())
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
		expectFramesFluid(testInfo, stats, idle)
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
		expectFramesFluid(testInfo, stats, idle)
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
		expectFramesFluid(testInfo, stats, idle)
	})

	test('Resize of a shape with text at baseline size', async ({ page }, testInfo) => {
		await prepare(page)
		const doc = baselineDocument()
		// A post-it with a paragraph of 200 words, far from the Bases, resized by its corner: each
		// move measures the text at the new width and hands the measure back to the core.
		doc.shapes.push(postIt('PT', 1800, 100, 300, 400, words(200)))
		await seed(page, doc)
		await setCamera(page, { x: 0, y: 0, zoom: 0.6 })
		await page.waitForTimeout(300)
		await click(page, { x: 1950, y: 300 })
		const idle = await idleFrame(page)
		await startPerf(page)
		await press(page, { x: 2100, y: 500 })
		for (let i = 1; i <= MOVES; i++)
			await moveTo(page, { x: 2100 + (250 * i) / MOVES, y: 500 + (200 * i) / MOVES }, 1)
		const grown = await readShape(page, 'PT')
		await release(page)
		const stats = await stopPerf(page)
		await report('resize of a shape with text', idle, stats, testInfo)
		expect(grown.w).toBeGreaterThan(500)
		expect(stats.moves.length).toBeGreaterThanOrEqual(MOVES)
		expect(percentile(stats.moves, 0.95)).toBeLessThanOrEqual(textResizeLimit(testInfo))
		expectFramesFluid(testInfo, stats, idle)
	})
})
