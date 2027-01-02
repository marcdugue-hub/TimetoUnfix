import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	chooseLanguage,
	click,
	drag,
	editingId,
	frame,
	installHostCommands,
	modifier,
	openEditor,
	part,
	postIt,
	presentShortcut,
	pressBehaviorSwitch,
	pressedTools,
	readCamera,
	readDocument,
	readHistory,
	readPresentation,
	readShape,
	readShapes,
	seed,
	selectedIds,
	sendHostPayload,
	toScreen,
	wheel,
} from './helpers'

/** What the test hook says about the mode, read without a pixel. */
interface LaserState {
	on: boolean
	trailPoints: number
	rings: number
	/** What the last drawn frame used, read from the constants it draws with (never a pixel). */
	dotOpacity?: number
	auraOpacity?: number
	trailOpacity?: number
	trailGroups?: number
	ringOpacity?: number
}

/** The laser pointer toggle of the zoom cluster: the same test id the palette tile had. */
const laserTile = (page: Page) => page.getByTestId('laser-tile')
const overlay = (page: Page) => page.getByTestId('laser-overlay')
const hint = (page: Page) => page.getByRole('status')
const board = (page: Page) => page.getByTestId('board')
const boardArea = (page: Page) => page.getByTestId('board-area')
const zoomControls = (page: Page) => page.getByTestId('zoom-controls')

async function laser(page: Page): Promise<LaserState> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.laser()
	})
}

/** Lets the overlay draw at least one frame, whatever the clock does. */
async function oneFrame(page: Page): Promise<void> {
	await page.clock.runFor(34)
}

/** Client position of a document point, as the Playwright mouse takes it. */
async function at(page: Page, x: number, y: number) {
	return toScreen(page, { x, y })
}

/** Turns the mode on from its tile, and waits until the overlay is drawn and sized. */
async function turnOn(page: Page): Promise<void> {
	await laserTile(page).click()
	await expect(laserTile(page)).toHaveAttribute('aria-pressed', 'true')
	await expect(overlay(page)).toHaveCount(1)
	await expect
		.poll(() => overlay(page).evaluate((n) => (n as HTMLCanvasElement).width))
		.toBeGreaterThan(0)
}

/** Moves the pointer over the board in a straight line, one event per point. */
async function moves(page: Page, points: { x: number; y: number }[]): Promise<void> {
	for (const p of points) {
		const s = await at(page, p.x, p.y)
		await page.mouse.move(s.x, s.y)
	}
}

/** Presses the board at a document point. */
async function pressBoard(page: Page, x: number, y: number): Promise<void> {
	const s = await at(page, x, y)
	await page.mouse.click(s.x, s.y)
}

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	// The fake clock lets a test age the trail and the rings by exact milliseconds; time keeps
	// flowing for the page load and the auto-waiting of the driver.
	await page.clock.install()
	await openEditor(page)
})

test.describe('The laser pointer is a page mode', () => {
	test('The laser tile turns the mode on and off', async ({ page }) => {
		await expect(laserTile(page)).toHaveAttribute('aria-pressed', 'false')
		expect((await laser(page)).on).toBe(false)
		await turnOn(page)
		expect((await laser(page)).on).toBe(true)
		await laserTile(page).click()
		await expect(laserTile(page)).toHaveAttribute('aria-pressed', 'false')
		expect((await laser(page)).on).toBe(false)
		await expect(overlay(page)).toHaveCount(0)
	})

	test('The mode leaves the document and the history untouched', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const document = await readDocument(page)
		const history = await readHistory(page)
		await turnOn(page)
		await moves(page, [
			{ x: 300, y: 300 },
			{ x: 400, y: 320 },
			{ x: 500, y: 340 },
		])
		await pressBoard(page, 400, 400)
		await pressBoard(page, 500, 400)
		await pressBoard(page, 600, 400)
		expect((await laser(page)).rings).toBe(3)
		await laserTile(page).click()
		expect((await laser(page)).on).toBe(false)
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Entering the mode closes an open text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 500, 200, 200, 200)] })
		const center = await at(page, 600, 300)
		await page.mouse.dblclick(center.x, center.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Plan')
		await turnOn(page)
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('Plan')
	})

	test('Entering the mode keeps the selection', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await turnOn(page)
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A reload starts with the mode off', async ({ page }) => {
		await turnOn(page)
		await moves(page, [
			{ x: 300, y: 300 },
			{ x: 400, y: 300 },
		])
		await pressBoard(page, 500, 300)
		expect((await laser(page)).trailPoints).toBeGreaterThan(0)
		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		expect(await laser(page)).toEqual({ on: false, trailPoints: 0, rings: 0 })
		await expect(laserTile(page)).toHaveAttribute('aria-pressed', 'false')
		await expect(hint(page)).toHaveCount(0)
	})

	test('Starting a presentation turns the mode off', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await seed(page, deck(['A', 'B']))
		await turnOn(page)
		await sendHostPayload(page, { name: 'present', from: 'first' })
		await expect.poll(async () => (await readPresentation(page)).running).toBe(true)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		expect((await laser(page)).on).toBe(false)
		await expect(laserTile(page)).toHaveAttribute('aria-pressed', 'false')
		await expect(page.getByTestId('laser-hint')).toHaveCount(0)
	})
})

test.describe('The laser tile names itself inside the window', () => {
	for (const lang of ['en', 'fr'] as const) {
		test(`The tooltip of the laser tile is wholly visible (${lang})`, async ({ page }) => {
			if (lang === 'fr') await chooseLanguage(page, 'fr')
			await laserTile(page).hover()
			await page.clock.runFor(500)
			const tooltip = page.getByRole('tooltip')
			await expect(tooltip).toHaveText(lang === 'fr' ? 'Pointeur laser' : 'Laser pointer')
			const box = await tooltip.boundingBox()
			const view = page.viewportSize()
			if (!box || !view) throw new Error('no tooltip box or viewport')
			expect(box.x).toBeGreaterThanOrEqual(0)
			expect(box.y).toBeGreaterThanOrEqual(0)
			expect(box.x + box.width).toBeLessThanOrEqual(view.width)
			expect(box.y + box.height).toBeLessThanOrEqual(view.height)
		})
	}
})

test.describe('The pointer is a red dot over the drawing area', () => {
	test('The cursor is hidden over the board', async ({ page }) => {
		await turnOn(page)
		await moves(page, [{ x: 400, y: 300 }])
		const cursor = await board(page).evaluate((n) => getComputedStyle(n).cursor)
		expect(cursor).toBe('none')
		await expect(overlay(page)).toHaveCount(1)
		const events = await overlay(page).evaluate((n) => getComputedStyle(n).pointerEvents)
		expect(events).toBe('none')
		const canvas = await overlay(page).boundingBox()
		const area = await boardArea(page).boundingBox()
		if (!canvas || !area) throw new Error('the overlay or the board area is not drawn')
		expect(canvas.x).toBeCloseTo(area.x, 0)
		expect(canvas.y).toBeCloseTo(area.y, 0)
		expect(canvas.width).toBeCloseTo(area.width, 0)
		expect(canvas.height).toBeCloseTo(area.height, 0)
		expect((await laser(page)).trailPoints).toBeGreaterThan(0)
	})

	test('The cursor comes back over a control', async ({ page }) => {
		await turnOn(page)
		await moves(page, [
			{ x: 400, y: 300 },
			{ x: 450, y: 320 },
		])
		const before = (await laser(page)).trailPoints
		expect(before).toBeGreaterThan(0)
		const tile = await page.getByTestId('palette-turfTeamOfTeams').boundingBox()
		if (!tile) throw new Error('the palette tile is not drawn')
		await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2)
		expect(
			await page.getByTestId('palette-turfTeamOfTeams').evaluate((n) => getComputedStyle(n).cursor),
		).toBe('pointer')
		expect((await laser(page)).trailPoints).toBe(before)
	})

	test('The dot is 20 % more transparent', async ({ page }) => {
		await turnOn(page)
		await moves(page, [{ x: 300, y: 300 }])
		await oneFrame(page)
		const state = await laser(page)
		expect(state.dotOpacity).toBe(0.8)
		expect(state.auraOpacity).toBeCloseTo(0.28)
	})

	test('The resting dot keeps the same opacity', async ({ page }) => {
		await turnOn(page)
		await moves(page, [
			{ x: 300, y: 300 },
			{ x: 400, y: 300 },
		])
		await page.clock.runFor(700)
		const state = await laser(page)
		expect(state.trailPoints).toBe(0)
		expect(state.dotOpacity).toBe(0.8)
		expect(state.auraOpacity).toBeCloseTo(0.28)
	})

	test.describe('on a high-DPI screen', () => {
		test.use({ deviceScaleFactor: 2 })

		test('The overlay is sharp on a high-DPI screen', async ({ page }) => {
			await turnOn(page)
			const box = await overlay(page).boundingBox()
			if (!box) throw new Error('the overlay is not drawn')
			const size = await overlay(page).evaluate((n) => {
				const c = n as HTMLCanvasElement
				return { width: c.width, height: c.height }
			})
			expect(await page.evaluate(() => window.devicePixelRatio)).toBe(2)
			expect(size.width).toBe(Math.round(box.width * 2))
			expect(size.height).toBe(Math.round(box.height * 2))
			const area = await boardArea(page).boundingBox()
			expect(box.width).toBeCloseTo(area?.width ?? -1, 0)
			expect(box.height).toBeCloseTo(area?.height ?? -1, 0)
		})
	})
})

test.describe('The trail follows the pointer', () => {
	test('The trail grows with the movement', async ({ page }) => {
		await turnOn(page)
		await moves(page, [{ x: 300, y: 300 }])
		const first = (await laser(page)).trailPoints
		await moves(page, [{ x: 400, y: 320 }])
		const second = (await laser(page)).trailPoints
		await moves(page, [{ x: 500, y: 340 }])
		const third = (await laser(page)).trailPoints
		expect(first).toBeGreaterThan(0)
		expect(second).toBeGreaterThan(first)
		expect(third).toBeGreaterThan(second)
	})

	test('The trail is 20 % more transparent', async ({ page }) => {
		await turnOn(page)
		await moves(page, [
			{ x: 300, y: 300 },
			{ x: 400, y: 320 },
			{ x: 500, y: 340 },
		])
		await oneFrame(page)
		const state = await laser(page)
		expect(state.trailPoints).toBeGreaterThan(0)
		expect(state.trailOpacity).toBe(0.8)
	})

	test('The trail is one group', async ({ page }) => {
		await turnOn(page)
		await moves(page, [
			{ x: 300, y: 300 },
			{ x: 360, y: 320 },
			{ x: 420, y: 300 },
			{ x: 480, y: 320 },
			{ x: 540, y: 300 },
			{ x: 600, y: 320 },
		])
		await oneFrame(page)
		const drawn = await laser(page)
		expect(drawn.trailPoints).toBeGreaterThanOrEqual(5)
		expect(drawn.trailGroups).toBe(1)
		await page.clock.runFor(700)
		const rested = await laser(page)
		expect(rested.trailPoints).toBe(0)
		expect(rested.trailGroups).toBe(0)
	})

	test('A crossing does not darken the trail', async ({ page }) => {
		await turnOn(page)
		// One piece per segment: a horizontal one, a diagonal that brings the pointer above the
		// crossing, a vertical one that crosses the horizontal one, and a last piece that takes the
		// pointer far from what is measured (so that the dot and its aura stay out of it).
		await moves(page, [
			{ x: 300, y: 300 },
			{ x: 500, y: 300 },
			{ x: 400, y: 220 },
			{ x: 400, y: 380 },
			{ x: 700, y: 450 },
		])
		await oneFrame(page)
		const cross = await at(page, 400, 300)
		// Away from the crossing, from the joints and from the ends of the pieces.
		const along = [
			...[320, 340, 360, 380, 420, 440, 460, 480].map((x) => ({ x, y: 300 })),
			...[240, 255, 270, 330, 345, 360].map((y) => ({ x: 400, y })),
		]
		const rest = await Promise.all(along.map((p) => at(page, p.x, p.y)))
		const [near, others] = await overlay(page).evaluate(
			(canvas, probe) => {
				const c = canvas as HTMLCanvasElement
				const box = c.getBoundingClientRect()
				const k = c.width / box.width
				const ctx = c.getContext('2d')
				if (!ctx) throw new Error('no 2d context')
				// The strongest alpha (0 to 255) in a small square around a client point.
				const alphaAt = (p: { x: number; y: number }, r: number) => {
					const x = Math.round((p.x - box.left) * k) - r
					const y = Math.round((p.y - box.top) * k) - r
					const data = ctx.getImageData(x, y, 2 * r + 1, 2 * r + 1).data
					let max = 0
					for (let i = 3; i < data.length; i += 4) max = Math.max(max, data[i] ?? 0)
					return max
				}
				const crossing = alphaAt(probe.cross, 1)
				const others = probe.rest.map((p) => alphaAt(p, 1))
				return [crossing, Math.max(...others)]
			},
			{ cross, rest },
		)
		expect(others).toBeGreaterThan(40)
		expect(near).toBeLessThanOrEqual((others ?? 0) + 2)
	})

	test('The trail disappears when the pointer rests', async ({ page }) => {
		await turnOn(page)
		await moves(page, [
			{ x: 300, y: 300 },
			{ x: 400, y: 300 },
			{ x: 500, y: 300 },
		])
		expect((await laser(page)).trailPoints).toBeGreaterThan(0)
		await page.clock.fastForward(600)
		expect((await laser(page)).trailPoints).toBe(0)
	})

	test('The trail goes with the mode', async ({ page }) => {
		await turnOn(page)
		await moves(page, [
			{ x: 300, y: 300 },
			{ x: 400, y: 300 },
			{ x: 500, y: 300 },
		])
		expect((await laser(page)).trailPoints).toBeGreaterThan(0)
		await page.keyboard.press('Escape')
		expect(await laser(page)).toEqual({ on: false, trailPoints: 0, rings: 0 })
		await expect(overlay(page)).toHaveCount(0)
	})
})

test.describe('A press makes a radar ring', () => {
	test('A press starts a ring', async ({ page }) => {
		await turnOn(page)
		await pressBoard(page, 400, 300)
		expect((await laser(page)).rings).toBe(1)
	})

	test('A new ring is 20 % more transparent', async ({ page }) => {
		await turnOn(page)
		await pressBoard(page, 400, 300)
		await oneFrame(page)
		const state = await laser(page)
		expect(state.rings).toBe(1)
		expect(state.ringOpacity).toBeCloseTo(0.72)
	})

	test('Several presses give several rings', async ({ page }) => {
		await turnOn(page)
		await pressBoard(page, 400, 300)
		await pressBoard(page, 500, 340)
		await pressBoard(page, 600, 380)
		expect((await laser(page)).rings).toBe(3)
	})

	test('A ring goes away after 700 milliseconds', async ({ page }) => {
		await turnOn(page)
		await pressBoard(page, 400, 300)
		expect((await laser(page)).rings).toBe(1)
		await page.clock.fastForward(700)
		expect((await laser(page)).rings).toBe(0)
	})

	test('A press on a control makes no ring', async ({ page }) => {
		await turnOn(page)
		await page.getByTestId('palette-turfTeamOfTeams').click()
		expect((await laser(page)).on).toBe(false)
		expect((await laser(page)).rings).toBe(0)
		// A fresh mode starts with no ring of its own.
		await turnOn(page)
		expect((await laser(page)).rings).toBe(0)
	})
})

test.describe('The board is inert while the mode is on', () => {
	const crew = () => bar('L', 'A', 160, 180, 100, 40)

	test('A press on the board selects nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), crew()] })
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		const document = await readDocument(page)
		await turnOn(page)
		await pressBoard(page, 900, 500)
		await click(page, { x: 210, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readDocument(page)).toEqual(document)
	})

	test('A drag on the board moves nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await turnOn(page)
		await drag(page, { x: 100, y: 200 }, { x: 200, y: 200 })
		expect((await readShape(page, 'A')).x).toBe(100)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('A press on the board creates nothing', async ({ page }) => {
		await page.getByTestId('palette-crewGovernance').click()
		expect(await pressedTools(page)).toEqual(['crewGovernance'])
		await turnOn(page)
		await pressBoard(page, 500, 300)
		expect(await readShapes(page)).toEqual([])
		// The armed tool is exactly the one that was armed: the Crew tool, and the mode stays on.
		await expect(page.getByTestId('palette-crewGovernance')).toHaveAttribute('aria-pressed', 'true')
		expect(
			await page
				.getByTestId('palette')
				.locator('button[data-testid^="palette-"][aria-pressed="true"]')
				.count(),
		).toBe(1)
		expect((await laser(page)).on).toBe(true)
	})

	test('A double press opens no text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 500, 200, 200, 200, 'Plan')] })
		const document = await readDocument(page)
		await turnOn(page)
		const center = await at(page, 600, 300)
		await page.mouse.dblclick(center.x, center.y)
		expect(await editingId(page)).toBeNull()
		expect(await readDocument(page)).toEqual(document)
	})

	test('Editing keys and shortcuts are ignored', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await drag(page, { x: 100, y: 200 }, { x: 160, y: 200 })
		expect((await readShape(page, 'A')).x).toBe(160)
		const document = await readDocument(page)
		const history = await readHistory(page)
		expect(await selectedIds(page)).toEqual(['A'])
		await turnOn(page)
		await page.keyboard.press('Delete')
		await page.keyboard.press(`${await modifier(page)}+z`)
		await page.keyboard.press(`${await modifier(page)}+a`)
		expect(await readDocument(page)).toEqual(document)
		expect((await readShape(page, 'A')).x).toBe(160)
		expect(await readHistory(page)).toEqual(history)
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('Wheel panning and zooming still work', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const document = await readDocument(page)
		await turnOn(page)
		const before = await readCamera(page)
		await wheel(page, { x: 400, y: 300 }, { x: 0, y: 120 })
		const panned = await readCamera(page)
		expect(panned).not.toEqual(before)
		await wheel(page, { x: 400, y: 300 }, { x: 0, y: -120 }, { ctrl: true })
		const zoomed = await readCamera(page)
		expect(zoomed.zoom).not.toBe(panned.zoom)
		expect(await readDocument(page)).toEqual(document)
		expect((await laser(page)).on).toBe(true)
	})

	test('The Mouse mode wheel zooms in laser mode', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const document = await readDocument(page)
		await page.getByTestId('navigation-mouse').click()
		await expect(page.getByTestId('navigation-mouse')).toHaveAttribute('aria-pressed', 'true')
		await turnOn(page)
		const at = await toScreen(page, { x: 150, y: 150 })
		await wheel(page, { x: 150, y: 150 }, { x: 0, y: -100 })
		expect((await readCamera(page)).zoom).toBeGreaterThan(1)
		const after = await toScreen(page, { x: 150, y: 150 })
		expect(after.x).toBeCloseTo(at.x, 0)
		expect(after.y).toBeCloseTo(at.y, 0)
		expect((await laser(page)).on).toBe(true)
		expect(await readDocument(page)).toEqual(document)
	})

	test('Space and a middle drag pan in laser mode without a ring', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const document = await readDocument(page)
		await turnOn(page)
		const mark = await toScreen(page, { x: 100, y: 100 })
		const from = await toScreen(page, { x: 600, y: 450 })
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 60, from.y, { steps: 6 })
		await page.mouse.up()
		await page.keyboard.up('Space')
		expect((await laser(page)).rings).toBe(0)
		await page.mouse.move(from.x, from.y)
		await page.mouse.down({ button: 'middle' })
		await page.mouse.move(from.x + 60, from.y, { steps: 6 })
		await page.mouse.up({ button: 'middle' })
		expect((await laser(page)).rings).toBe(0)
		expect((await toScreen(page, { x: 100, y: 100 })).x).toBeCloseTo(mark.x + 120, 0)
		expect((await laser(page)).on).toBe(true)
		expect(await readDocument(page)).toEqual(document)
	})

	test('An Alt drag duplicates nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), bar('L', 'A', 160, 180, 100, 40)] })
		const document = await readDocument(page)
		await turnOn(page)
		await page.keyboard.down('Alt')
		await drag(page, { x: 210, y: 200 }, { x: 410, y: 200 })
		await page.keyboard.up('Alt')
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A Shift drag starts no rectangle', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), bar('L', 'A', 160, 180, 100, 40)] })
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		const document = await readDocument(page)
		await turnOn(page)
		await page.keyboard.down('Shift')
		await drag(page, { x: 300, y: 300 }, { x: 500, y: 400 })
		await page.keyboard.up('Shift')
		expect(await page.getByTestId('brush-rectangle').count()).toBe(0)
		expect(await page.getByTestId('brush-lasso').count()).toBe(0)
		expect(await page.getByTestId('brush-add').count()).toBe(0)
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readDocument(page)).toEqual(document)
	})
})

test.describe('Escape leaves the mode', () => {
	test('Escape leaves the mode', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), bar('L', 'A', 160, 180, 100, 40)] })
		await turnOn(page)
		await page.keyboard.press('Escape')
		expect((await laser(page)).on).toBe(false)
		await expect(hint(page)).toHaveCount(0)
		await expect(overlay(page)).toHaveCount(0)
		await click(page, { x: 210, y: 200 })
		expect(await selectedIds(page)).toEqual(['L'])
	})

	test('Escape changes nothing else', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await drag(page, { x: 100, y: 200 }, { x: 160, y: 200 })
		const document = await readDocument(page)
		const history = await readHistory(page)
		expect(await selectedIds(page)).toEqual(['A'])
		await turnOn(page)
		await page.keyboard.press('Escape')
		expect(await selectedIds(page)).toEqual(['A'])
		expect((await readShape(page, 'A')).x).toBe(160)
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual(history)
	})
})

test.describe('A press on a control leaves the mode and still acts', () => {
	test('A press on the palette leaves the mode and arms its tool', async ({ page }) => {
		await turnOn(page)
		await page.getByTestId('palette-crewGovernance').click()
		expect((await laser(page)).on).toBe(false)
		await expect(page.getByTestId('palette-crewGovernance')).toHaveAttribute('aria-pressed', 'true')
		await click(page, { x: 600, y: 300 })
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['crewGovernance'])
	})

	test('A press on the top toolbar leaves the mode and acts', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 400, y: 300, w: 240, h: 44 }],
		})
		await expect(part(page, 'C', 'surface')).toHaveAttribute('filter', 'url(#shape-shadow)')
		await turnOn(page)
		await pressBehaviorSwitch(page, 'shadows-switch')
		expect((await laser(page)).on).toBe(false)
		await expect(page.getByTestId('shadows-switch')).toHaveAttribute('aria-checked', 'false')
		await expect(part(page, 'C', 'surface')).not.toHaveAttribute('filter', 'url(#shape-shadow)')
	})

	test('A press on the Help button leaves the mode and opens the dialog', async ({ page }) => {
		await turnOn(page)
		await page.getByTestId('file-group').getByTestId('help-button').click()
		expect((await laser(page)).on).toBe(false)
		await expect(page.getByTestId('help-dialog')).toBeVisible()
	})

	test('A press on the zoom controls leaves the mode and zooms', async ({ page }) => {
		await turnOn(page)
		expect((await readCamera(page)).zoom).toBe(1)
		await page.getByTestId('zoom-in').click()
		expect((await laser(page)).on).toBe(false)
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 5)
	})

	test('A press on the laser tile only leaves the mode', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const document = await readDocument(page)
		await turnOn(page)
		await laserTile(page).click()
		expect((await laser(page)).on).toBe(false)
		expect(await pressedTools(page)).toEqual([])
		expect(await readDocument(page)).toEqual(document)
	})
})

test.describe('A press on a control leaves the mode and still acts', () => {
	test('A press on the Hand toggle leaves the mode and turns the Hand on', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await turnOn(page)
		const hand = page.getByTestId('hand-tool')
		await hand.click()
		expect((await laser(page)).on).toBe(false)
		await expect(hand).toHaveAttribute('aria-pressed', 'true')
		const mark = await at(page, 100, 100)
		const from = await at(page, 700, 500)
		await page.mouse.move(from.x, from.y)
		await page.mouse.down()
		await page.mouse.move(from.x + 60, from.y, { steps: 6 })
		await page.mouse.up()
		expect((await laser(page)).rings).toBe(0)
		expect((await at(page, 100, 100)).x).toBeCloseTo(mark.x + 60, 0)
	})
})

test.describe('The hint says how to leave', () => {
	test('The hint is shown only in the mode', async ({ page }) => {
		await expect(hint(page)).toHaveCount(0)
		await turnOn(page)
		await expect(hint(page)).toBeVisible()
		await expect(hint(page)).toHaveText('Press Esc to exit the laser pointer')
		await page.keyboard.press('Escape')
		await expect(hint(page)).toHaveCount(0)
	})

	test('The hint keeps clear of the zoom controls', async ({ page }) => {
		await page.setViewportSize({ width: 500, height: 360 })
		await turnOn(page)
		const hintBox = await hint(page).boundingBox()
		const zoomBox = await zoomControls(page).boundingBox()
		const area = await boardArea(page).boundingBox()
		if (!hintBox || !zoomBox || !area) throw new Error('the hint or the controls are not drawn')
		const overlap =
			hintBox.x < zoomBox.x + zoomBox.width &&
			hintBox.x + hintBox.width > zoomBox.x &&
			hintBox.y < zoomBox.y + zoomBox.height &&
			hintBox.y + hintBox.height > zoomBox.y
		expect(overlap).toBe(false)
		for (const box of [hintBox, zoomBox]) {
			expect(box.x).toBeGreaterThanOrEqual(area.x)
			expect(box.y).toBeGreaterThanOrEqual(area.y)
			expect(box.x + box.width).toBeLessThanOrEqual(area.x + area.width)
			expect(box.y + box.height).toBeLessThanOrEqual(area.y + area.height)
		}
	})

	test.describe('in French', () => {
		test.use({ locale: 'fr-FR' })

		test('The hint is written in the language of the interface', async ({ page }) => {
			await chooseLanguage(page, 'fr')
			await turnOn(page)
			await expect(hint(page)).toHaveText('Appuyez sur Échap pour quitter le pointeur laser')
			await chooseLanguage(page, 'en')
			expect((await laser(page)).on).toBe(false)
			await turnOn(page)
			await expect(hint(page)).toHaveText('Press Esc to exit the laser pointer')
		})
	})
})

/** Frames of 1280 by 720 side by side, the transition cut. */
function deck(ids: string[]) {
	return {
		nextId: 100,
		settings: { nonOverlap: true, guides: false, transition: 'cut' as const },
		shapes: ids.map((id, i) => frame({ id, x: i * 2000, y: 0, name: id })),
	}
}

/** Starts the presentation with its shortcut and waits until it shows the first slide. */
async function present(page: Page): Promise<void> {
	await presentShortcut(page)
	await expect.poll(async () => (await readPresentation(page)).slideId).toBe('A')
}

/** Moves the pointer over the screen, one event per point, in client pixels. */
async function screenMoves(page: Page, points: { x: number; y: number }[]): Promise<void> {
	for (const p of points) await page.mouse.move(p.x, p.y)
}

const presentationView = (page: Page) => page.getByTestId('presentation-view')

test.describe('The laser is drawn during a presentation', () => {
	test('The laser follows the pointer in a presentation', async ({ page }) => {
		await seed(page, deck(['A', 'B']))
		await present(page)
		await screenMoves(page, [
			{ x: 300, y: 300 },
			{ x: 340, y: 310 },
			{ x: 380, y: 320 },
			{ x: 420, y: 330 },
		])
		await oneFrame(page)
		const state = await laser(page)
		expect(state.on).toBe(true)
		expect(state.dotOpacity ?? 0).toBeGreaterThan(0)
		expect(state.trailPoints).toBeGreaterThanOrEqual(2)
		expect(await presentationView(page).evaluate((n) => getComputedStyle(n).cursor)).toBe('none')
	})

	test('A press makes a ring in a presentation', async ({ page }) => {
		await seed(page, deck(['A', 'B']))
		await present(page)
		await page.mouse.click(500, 300)
		expect((await laser(page)).rings).toBe(1)
		expect((await readPresentation(page)).slideId).toBe('B')
	})

	test('The highlighter hides the laser', async ({ page }) => {
		await seed(page, deck(['A', 'B']))
		await present(page)
		await page.keyboard.press('h')
		await expect(page.getByTestId('presentation-highlighter')).toBeVisible()
		await screenMoves(page, [
			{ x: 300, y: 300 },
			{ x: 340, y: 310 },
			{ x: 380, y: 320 },
		])
		await oneFrame(page)
		const moved = await laser(page)
		expect(moved.dotOpacity ?? 0).toBe(0)
		expect(moved.trailPoints).toBe(0)
		await page.mouse.down()
		await page.mouse.move(500, 320, { steps: 5 })
		await page.mouse.up()
		expect((await readPresentation(page)).strokes).toBe(1)
		expect((await laser(page)).rings).toBe(0)
	})

	test('The laser goes with the presentation', async ({ page }) => {
		await seed(page, deck(['A', 'B']))
		await present(page)
		await screenMoves(page, [
			{ x: 300, y: 300 },
			{ x: 340, y: 310 },
			{ x: 380, y: 320 },
		])
		await oneFrame(page)
		expect((await laser(page)).trailPoints).toBeGreaterThan(0)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		const state = await laser(page)
		expect(state).toMatchObject({ on: false, trailPoints: 0, rings: 0 })
		expect(await board(page).evaluate((n) => getComputedStyle(n).cursor)).not.toBe('none')
	})
})
