import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	click,
	drag,
	drawnBrush,
	editingId,
	editorText,
	eventLog,
	handlePoint,
	modifier,
	openEditor,
	openFile,
	openPageList,
	pageNameField,
	pageRow,
	postIt,
	pressEscape,
	pressedTools,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	readTtufx,
	redo,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	undo,
	WORLD,
	wheel,
} from './helpers'
import { PHONE, swipe, tabletPage } from './helpers/touch'

/**
 * The navigation modes, the temporary Hand and the middle-button pan (change `mouse-wheel-zoom`).
 * Each Playwright context starts with an empty storage, so Trackpad is the mode unless a test
 * presses Mouse or writes the profile with `addInitScript`.
 */

const A_OUTLINE = { x: 100, y: 200 }

const cluster = (page: Page) => page.getByTestId('zoom-controls')
const trackpad = (page: Page) => page.getByTestId('navigation-trackpad')
const mouse = (page: Page) => page.getByTestId('navigation-mouse')
const minus = (page: Page) => page.getByTestId('zoom-out')
const navigationSeparator = (page: Page) => page.getByTestId('zoom-navigation-separator')
const tooltip = (page: Page) => page.getByRole('tooltip')

/** The tooltip is shown whole, inside the window (the cluster sits at the bottom of the board). */
async function expectInWindow(page: Page): Promise<void> {
	const box = await tooltip(page).boundingBox()
	const size = page.viewportSize()
	if (!box || !size) throw new Error('the tooltip is not drawn')
	expect(box.y).toBeGreaterThanOrEqual(0)
	expect(box.y + box.height).toBeLessThanOrEqual(size.height)
	expect(box.x).toBeGreaterThanOrEqual(0)
	expect(box.x + box.width).toBeLessThanOrEqual(size.width)
}

/** The mode the buttons show: the one marked pressed, after checking that exactly one is. */
async function shownMode(page: Page): Promise<'trackpad' | 'mouse'> {
	const t = await trackpad(page).getAttribute('aria-pressed')
	const m = await mouse(page).getAttribute('aria-pressed')
	expect([t, m].sort()).toEqual(['false', 'true'])
	return t === 'true' ? 'trackpad' : 'mouse'
}

test.describe('The zoom controls sit at the bottom right of the board area', () => {
	test('The navigation buttons open the cluster', async ({ page }) => {
		await openEditor(page)
		await expect(trackpad(page)).toBeVisible()
		const ids = await cluster(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([
			'navigation-trackpad',
			'navigation-mouse',
			'zoom-out',
			'zoom-level',
			'zoom-in',
			'hand-tool',
			'laser-tile',
		])
		await expect(navigationSeparator(page)).toBeVisible()
		const m = await mouse(page).boundingBox()
		const bar = await navigationSeparator(page).boundingBox()
		const z = await minus(page).boundingBox()
		if (!m || !bar || !z) throw new Error('the cluster is not drawn')
		expect(bar.x).toBeGreaterThanOrEqual(m.x + m.width)
		expect(bar.x + bar.width).toBeLessThanOrEqual(z.x)
		expect(bar.height).toBeGreaterThan(bar.width)
	})
})

test.describe('The cluster opens with the navigation choice', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Trackpad is pressed by default', async ({ page }) => {
		await expect(trackpad(page)).toHaveAttribute('aria-pressed', 'true')
		await expect(mouse(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('Pressing Mouse switches the mode', async ({ page }) => {
		await mouse(page).click()
		await expect(mouse(page)).toHaveAttribute('aria-pressed', 'true')
		await expect(trackpad(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('Pressing the current mode keeps it', async ({ page }) => {
		await trackpad(page).click()
		await expect(trackpad(page)).toHaveAttribute('aria-pressed', 'true')
		await expect(mouse(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('The navigation buttons work from the keyboard', async ({ page }) => {
		await trackpad(page).focus()
		await page.keyboard.press('Tab')
		await expect(mouse(page)).toBeFocused()
		await expect(tooltip(page)).toBeVisible()
		await page.keyboard.press('Enter')
		expect(await shownMode(page)).toBe('mouse')
		await page.keyboard.press('Shift+Tab')
		await expect(trackpad(page)).toBeFocused()
		await expect(tooltip(page)).toBeVisible()
		await page.keyboard.press('Space')
		expect(await shownMode(page)).toBe('trackpad')
	})

	test('The inactive button is muted and enabled', async ({ page }) => {
		const opacity = (button: ReturnType<typeof mouse>) =>
			button.evaluate((n) => Number(getComputedStyle(n).opacity))
		expect(await opacity(mouse(page))).toBeLessThan(await opacity(trackpad(page)))
		await expect(mouse(page)).not.toHaveAttribute('disabled', /.*/)
		await expect(mouse(page)).not.toHaveAttribute('aria-disabled', /.*/)
		await mouse(page).click()
		expect(await shownMode(page)).toBe('mouse')
		expect(await opacity(trackpad(page))).toBeLessThan(await opacity(mouse(page)))
	})

	test('The tooltip of the inactive button names the target mode', async ({ page }) => {
		await mouse(page).hover()
		await expect(tooltip(page)).toHaveText('Switch to mouse navigation')
		await expectInWindow(page)
		await trackpad(page).hover()
		await expect(tooltip(page)).toHaveText('Trackpad navigation')
		await expectInWindow(page)
	})

	test('Switching the mode keeps the camera, the selection and the tool', async ({ page }) => {
		await seed(page, WORLD)
		await setCamera(page, { x: -40, y: -20, zoom: 1.5 })
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await armTool(page, 'crewBar')
		const camera = await readCamera(page)
		await mouse(page).click()
		expect(await shownMode(page)).toBe('mouse')
		expect(await readCamera(page)).toEqual(camera)
		expect(camera.zoom).toBe(1.5)
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await pressedTools(page)).toEqual(['crewBar'])
	})

	test('Switching the mode adds no undo step', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		const moved = (await readDocument(page)).shapes.find((s) => s.id === 'A')?.x
		expect(moved).toBe(130)
		expect((await readHistory(page)).undo).toBe(1)
		await mouse(page).click()
		await trackpad(page).click()
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(100)
		expect(await shownMode(page)).toBe('trackpad')
		await redo(page)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(moved)
	})
})

/** A point of the Base A of `WORLD`, away from its handles and its members. */
const IN_A = { x: 130, y: 130 }

/** Presses the Mouse button and checks that Mouse is the mode. */
async function chooseMouse(page: Page): Promise<void> {
	await mouse(page).click()
	expect(await shownMode(page)).toBe('mouse')
}

/** An empty place of the background of `WORLD`, and a document point whose screen place tells the pan. */
const EMPTY = { x: 700, y: 500 }
const MARK = { x: 100, y: 100 }

/** Counts the repeated Space keydowns that reach the window from now on. */
async function watchRepeats(page: Page): Promise<void> {
	await page.evaluate(() => {
		const w = window as unknown as { __repeats?: number }
		w.__repeats = 0
		window.addEventListener(
			'keydown',
			(e) => {
				if (e.key === ' ' && e.repeat) w.__repeats = (w.__repeats ?? 0) + 1
			},
			true,
		)
	})
}

async function repeats(page: Page): Promise<number> {
	return page.evaluate(() => (window as unknown as { __repeats?: number }).__repeats ?? 0)
}

/** The cursor the pointer shows at a client point: the computed cursor of the element under it. */
async function cursorAt(page: Page, at: { x: number; y: number }): Promise<string> {
	return page.evaluate(({ x, y }) => {
		const element = document.elementFromPoint(x, y)
		return element ? getComputedStyle(element).cursor : ''
	}, at)
}

/** True when the cursor at a client point is a hand, open or closed. */
async function handShown(page: Page, at: { x: number; y: number }): Promise<boolean> {
	return ['grab', 'grabbing'].includes(await cursorAt(page, at))
}

/** The document point under the centre of the visible board area. */
async function centreInDocument(page: Page): Promise<{ x: number; y: number }> {
	const area = await page.getByTestId('board-area').boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	const camera = await readCamera(page)
	return { x: camera.x + area.width / 2 / camera.zoom, y: camera.y + area.height / 2 / camera.zoom }
}

/** The board page holding `WORLD`, with Mouse as the mode. */
async function openInMouseMode(page: Page): Promise<void> {
	await openEditor(page)
	await seed(page, WORLD)
	await chooseMouse(page)
}

/** The zoom that Ctrl and a wheel turn of `dy` give in Trackpad mode, in a fresh page. */
async function trackpadCtrlZoom(page: Page, dy: number): Promise<number> {
	const fresh = await page.context().browser()?.newPage()
	if (!fresh) throw new Error('no browser')
	await openEditor(fresh)
	await seed(fresh, WORLD)
	await wheel(fresh, IN_A, { y: dy }, { ctrl: true })
	const zoom = (await readCamera(fresh)).zoom
	await fresh.close()
	return zoom
}

test.describe('Camera', () => {
	test('Trackpad mode pans on both axes', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		expect(await shownMode(page)).toBe('trackpad')
		const before = await toScreen(page, { x: 100, y: 100 })
		const zoom = (await readCamera(page)).zoom
		await wheel(page, { x: 400, y: 300 }, { x: 60, y: 100 })
		const after = await toScreen(page, { x: 100, y: 100 })
		expect(after.x).toBeCloseTo(before.x - 60, 5)
		expect(after.y).toBeCloseTo(before.y - 100, 5)
		expect((await readCamera(page)).zoom).toBe(zoom)
	})

	test('A recorded wheel pan replays as a pan in Mouse mode', async ({ browser }) => {
		const recording = await browser.newPage()
		await openEditor(recording)
		await seed(recording, WORLD)
		await wheel(recording, { x: 400, y: 300 }, { x: 30, y: 120 })
		const recorded = await readCamera(recording)
		expect(recorded.zoom).toBe(1)
		const log = await eventLog(recording)
		expect(log.some((input) => input.type === 'wheel')).toBe(true)
		await recording.close()

		const replaying = await browser.newPage()
		await openEditor(replaying)
		await mouse(replaying).click()
		expect(await shownMode(replaying)).toBe('mouse')
		await seed(replaying, WORLD)
		await replaying.evaluate((l) => window.__e2e?.replay(l), log)
		expect(await readCamera(replaying)).toEqual(recorded)
		await replaying.close()
	})

	test('Mouse mode zooms around the pointer', async ({ page }) => {
		await openInMouseMode(page)
		const at = await toScreen(page, IN_A)
		await wheel(page, IN_A, { y: -100 })
		const zoom = (await readCamera(page)).zoom
		expect(zoom).toBeGreaterThan(1)
		const after = await toScreen(page, IN_A)
		expect(after.x).toBeCloseTo(at.x, 0)
		expect(after.y).toBeCloseTo(at.y, 0)
		expect(zoom).toBeCloseTo(await trackpadCtrlZoom(page, -100), 10)
	})

	test('Mouse mode zooms out on a wheel turn down', async ({ page }) => {
		await openInMouseMode(page)
		const at = await toScreen(page, IN_A)
		await wheel(page, IN_A, { y: 100 })
		expect((await readCamera(page)).zoom).toBeLessThan(1)
		const after = await toScreen(page, IN_A)
		expect(after.x).toBeCloseTo(at.x, 0)
		expect(after.y).toBeCloseTo(at.y, 0)
	})

	test('Mouse mode zooms with a modifier held', async ({ page }) => {
		await openInMouseMode(page)
		const document = await readDocument(page)
		const at = await toScreen(page, IN_A)
		const zooms = [(await readCamera(page)).zoom]
		for (const key of ['Shift', 'Control', 'Alt']) {
			await page.mouse.move(at.x, at.y)
			await page.keyboard.down(key)
			await page.mouse.wheel(0, -100)
			await page.keyboard.up(key)
			zooms.push((await readCamera(page)).zoom)
			const after = await toScreen(page, IN_A)
			expect(after.x).toBeCloseTo(at.x, 0)
			expect(after.y).toBeCloseTo(at.y, 0)
		}
		const factors = zooms.slice(1).map((z, i) => z / (zooms[i] ?? 1))
		expect(factors[0]).toBeGreaterThan(1)
		for (const f of factors) expect(f).toBeCloseTo(factors[0] ?? 0, 10)
		expect(await selectedIds(page)).toEqual([])
		expect(await readDocument(page)).toEqual(document)
	})

	test('Mouse mode ignores a horizontal scroll', async ({ page }) => {
		await openInMouseMode(page)
		const camera = await readCamera(page)
		await wheel(page, IN_A, { x: 100 })
		expect(await readCamera(page)).toEqual(camera)
	})

	test('Mouse mode zoom is bounded', async ({ page }) => {
		await openInMouseMode(page)
		for (let i = 0; i < 20; i++) await wheel(page, IN_A, { y: 100 })
		expect((await readCamera(page)).zoom).toBeCloseTo(0.05, 10)
		for (let i = 0; i < 20; i++) await wheel(page, IN_A, { y: -100 })
		expect((await readCamera(page)).zoom).toBeCloseTo(8, 10)
	})

	test('A Mouse mode zoom replays in Trackpad mode', async ({ browser }) => {
		const recording = await browser.newPage()
		await openEditor(recording)
		await seed(recording, WORLD)
		await chooseMouse(recording)
		await wheel(recording, IN_A, { y: -100 })
		const recorded = await readCamera(recording)
		expect(recorded.zoom).toBeGreaterThan(1)
		const log = await eventLog(recording)
		await recording.close()

		const replaying = await browser.newPage()
		await openEditor(replaying)
		expect(await shownMode(replaying)).toBe('trackpad')
		await seed(replaying, WORLD)
		await replaying.evaluate((l) => window.__e2e?.replay(l), log)
		expect(await readCamera(replaying)).toEqual(recorded)
		await replaying.close()
	})
})

test.describe('The mouse and pen gestures stay the same on every device', () => {
	test('A Mouse mode wheel zooms on a tablet page', async ({ browser }) => {
		const page = await tabletPage(browser)
		await chooseMouse(page)
		await seed(page, WORLD)
		const at = await toScreen(page, IN_A)
		await wheel(page, IN_A, { y: -100 })
		expect((await readCamera(page)).zoom).toBeGreaterThan(1)
		const after = await toScreen(page, IN_A)
		expect(after.x).toBeCloseTo(at.x, 0)
		expect(after.y).toBeCloseTo(at.y, 0)
		await page.context().close()
	})

	test('A mouse wheel zooms and a middle drag pans on a phone page', async ({ browser }) => {
		const context = await browser.newContext({ ...PHONE, locale: 'en-US' })
		await context.addInitScript(() => {
			window.localStorage.setItem('ttufx.navigation', 'mouse')
		})
		const page = await context.newPage()
		await openEditor(page)
		await seed(page, WORLD)
		const document = await readDocument(page)
		await wheel(page, IN_A, { y: -100 })
		const zoomed = await readCamera(page)
		expect(zoomed.zoom).toBeGreaterThan(1)
		const mark = await toScreen(page, IN_A)
		await middleDrag(page, mark, 80, 0)
		const after = await toScreen(page, IN_A)
		expect(after.x).toBeCloseTo(mark.x + 80, 0)
		expect((await readCamera(page)).zoom).toBe(zoomed.zoom)
		expect(await readDocument(page)).toEqual(document)
		await context.close()
	})

	test('A finger pan is the same in both navigation modes', async ({ browser }) => {
		const page = await tabletPage(browser)
		await mouse(page).click()
		expect(await shownMode(page)).toBe('mouse')
		await seed(page, WORLD)
		const zoom = (await readCamera(page)).zoom
		const before = await toScreen(page, { x: 100, y: 100 })
		const from = await toScreen(page, { x: 600, y: 600 })
		await swipe(page, from, { x: from.x - 80, y: from.y })
		const after = await toScreen(page, { x: 100, y: 100 })
		expect(after.x).toBeCloseTo(before.x - 80, 0)
		expect(after.y).toBeCloseTo(before.y, 0)
		expect((await readCamera(page)).zoom).toBe(zoom)
		await page.context().close()
	})
})

test.describe('The number shows the current zoom', () => {
	test('The number follows a Mouse mode wheel zoom', async ({ page }) => {
		await openInMouseMode(page)
		await expect(page.getByTestId('zoom-level')).toHaveText('100 %')
		await wheel(page, IN_A, { y: -100 })
		const zoom = (await readCamera(page)).zoom
		await expect(page.getByTestId('zoom-level')).toHaveText(`${Math.round(zoom * 100)} %`)
		await expect(page.getByTestId('zoom-level')).not.toHaveText('100 %')
	})
})

test.describe('Zooming is camera state and never an undo step', () => {
	test('A Mouse mode wheel zoom keeps an open text open', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 400, 300)], settings: { nonOverlap: true } })
		await chooseMouse(page)
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		await wheel(page, { x: 500, y: 400 }, { y: -100 })
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
		expect((await readCamera(page)).zoom).toBeGreaterThan(1)
		await pressEscape(page)
		expect(await editingId(page)).toBeNull()
		expect((await readHistory(page)).undo).toBe(1)
	})
})

test.describe('The navigation choice is remembered on the device', () => {
	test('Navigation is remembered on the device', async ({ page, context }) => {
		await openEditor(page)
		await chooseMouse(page)
		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(mouse(page)).toHaveAttribute('aria-pressed', 'true')
		expect(await shownMode(page)).toBe('mouse')
		const other = await context.newPage()
		await openEditor(other)
		await expect(mouse(other)).toHaveAttribute('aria-pressed', 'true')
		expect(await shownMode(other)).toBe('mouse')
		await other.close()
	})

	test('Navigation is not part of the document', async ({ page, browser }) => {
		await openEditor(page)
		await expect(page).toHaveTitle('TimeToUnfix')
		await chooseMouse(page)
		// The press did not mark the document modified.
		await expect(page).toHaveTitle('TimeToUnfix')
		const saved = await saveFile(page)
		const content = readTtufx(saved.bytes)
		const written = JSON.stringify([content.manifest, content.document, content.readme])
		expect(written).not.toMatch(/navigation|trackpad|"mouse"/i)
		const other = await browser.newContext()
		const fresh = await other.newPage()
		await openEditor(fresh)
		const opened = await openFile(fresh, saved.bytes)
		expect(await shownMode(opened)).toBe('trackpad')
		await other.close()
	})

	test('An unreadable stored mode falls back to Trackpad', async ({ page }) => {
		await page.addInitScript(() => {
			window.localStorage.setItem('ttufx.navigation', 'wheel')
		})
		await openEditor(page)
		expect(await shownMode(page)).toBe('trackpad')
	})
})

test.describe('Space and a drag pan the board with a temporary Hand', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Space in an open text types a space', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 300, 200, 200, 'Plan')] })
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await page.keyboard.press('End')
		const over = await toScreen(page, { x: 450, y: 350 })
		await page.mouse.move(over.x, over.y)
		await page.keyboard.down('Space')
		expect(await handShown(page, over)).toBe(false)
		await page.keyboard.up('Space')
		await page.keyboard.type('B')
		expect(await editorText(page)).toBe('Plan B')
	})

	test('Space on a focused button presses it', async ({ page }) => {
		await page.getByTestId('zoom-in').focus()
		const over = await toScreen(page, { x: 300, y: 300 })
		await page.mouse.move(over.x, over.y)
		await page.keyboard.down('Space')
		expect(await handShown(page, over)).toBe(false)
		await page.keyboard.up('Space')
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
	})

	test('Space in a text field types a space', async ({ page }) => {
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		await page.keyboard.press(`${await modifier(page)}+a`)
		await page.keyboard.type('My')
		await page.keyboard.down('Space')
		const over = await toScreen(page, { x: 300, y: 300 })
		expect(await handShown(page, over)).toBe(false)
		await page.keyboard.up('Space')
		await page.keyboard.type('page')
		await expect(pageNameField(page)).toHaveValue('My page')
	})

	test('A control still works while Space is held', async ({ page }) => {
		await seed(page, WORLD)
		await click(page, { x: 700, y: 500 })
		const centre = await centreInDocument(page)
		await page.keyboard.down('Space')
		await page.getByTestId('zoom-in').click()
		await page.keyboard.up('Space')
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
		const after = await centreInDocument(page)
		expect(after.x).toBeCloseTo(centre.x, 5)
		expect(after.y).toBeCloseTo(centre.y, 5)
	})

	test('Space during a drag leaves the drag in control', async ({ page }) => {
		await seed(page, WORLD)
		const camera = await readCamera(page)
		const before = await readShape(page, 'm1')
		const from = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.move(from.x, from.y)
		await page.mouse.down()
		await page.mouse.move(from.x + 40, from.y, { steps: 5 })
		await page.keyboard.down('Space')
		expect(await handShown(page, { x: from.x + 40, y: from.y })).toBe(false)
		await page.mouse.move(from.x + 80, from.y, { steps: 5 })
		expect(await handShown(page, { x: from.x + 80, y: from.y })).toBe(false)
		await page.mouse.up()
		await page.keyboard.up('Space')
		expect((await readShape(page, 'm1')).x).toBeCloseTo(before.x + 80, 5)
		expect(await readCamera(page)).toEqual(camera)
	})

	test('Holding Space shows an open hand', async ({ page }) => {
		await seed(page, WORLD)
		const over = await toScreen(page, EMPTY)
		await page.mouse.move(over.x, over.y)
		const before = await cursorAt(page, over)
		await page.keyboard.down('Space')
		expect(await cursorAt(page, over)).toBe('grab')
		await page.keyboard.up('Space')
		expect(await cursorAt(page, over)).toBe(before)
	})

	test('A Space drag on the background pans the board', async ({ page }) => {
		await seed(page, WORLD)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 120, from.y + 40, { steps: 8 })
		expect(await cursorAt(page, { x: from.x + 120, y: from.y + 40 })).toBe('grabbing')
		expect(await drawnBrush(page)).toBeNull()
		await page.mouse.up()
		await page.keyboard.up('Space')
		const after = await toScreen(page, MARK)
		expect(after.x).toBeCloseTo(mark.x + 120, 0)
		expect(after.y).toBeCloseTo(mark.y + 40, 0)
	})

	test('A Space drag on a shape pans and moves nothing', async ({ page }) => {
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		const document = await readDocument(page)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 100, from.y, { steps: 8 })
		await page.mouse.up()
		await page.keyboard.up('Space')
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 100, 0)
		expect(await readDocument(page)).toEqual(document)
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A Space drag from a handle resizes nothing', async ({ page }) => {
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		const a = await readShape(page, 'A')
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, handlePoint('br', a))
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 80, from.y, { steps: 8 })
		await page.mouse.up()
		await page.keyboard.up('Space')
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 80, 0)
		expect(await readShape(page, 'A')).toEqual(a)
	})

	test('The Space pan follows the pointer at any zoom', async ({ page }) => {
		await seed(page, WORLD)
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		const from = await toScreen(page, IN_A)
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 100, from.y, { steps: 8 })
		await page.mouse.up()
		await page.keyboard.up('Space')
		expect((await readCamera(page)).zoom).toBe(2)
		const after = await toScreen(page, IN_A)
		expect(after.x).toBeCloseTo(from.x + 100, 0)
		expect(after.y).toBeCloseTo(from.y, 0)
	})

	test('A Space press without a drag keeps the selection', async ({ page }) => {
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.down('Space')
		await click(page, EMPTY)
		await click(page, { x: 200, y: 200 })
		await page.keyboard.up('Space')
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A Space double press and right press do nothing on the board', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 300)] })
		const at = await toScreen(page, { x: 500, y: 400 })
		await page.mouse.move(at.x, at.y)
		await page.keyboard.down('Space')
		await page.mouse.dblclick(at.x, at.y)
		await page.mouse.click(at.x, at.y, { button: 'right' })
		await page.keyboard.up('Space')
		expect(await editingId(page)).toBeNull()
		await expect(page.getByTestId('context-menu')).toHaveCount(0)
	})

	test('Releasing Space restores the armed tool', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewBar')
		const mark = await toScreen(page, MARK)
		const at = await toScreen(page, EMPTY)
		await page.mouse.move(at.x, at.y)
		await page.keyboard.down('Space')
		await page.mouse.click(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 60, at.y, { steps: 6 })
		await page.mouse.up()
		await page.keyboard.up('Space')
		expect((await readDocument(page)).shapes).toEqual([])
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 60, 0)
		expect(await pressedTools(page)).toEqual(['crewBar'])
		await page.mouse.click(at.x - 200, at.y)
		const crews = (await readDocument(page)).shapes.filter((s) => s.kind === 'crewBar')
		expect(crews).toHaveLength(1)
	})

	test('Releasing Space during a pan finishes the pan', async ({ page }) => {
		await seed(page, WORLD)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 50, from.y, { steps: 5 })
		await page.keyboard.up('Space')
		await page.mouse.move(from.x + 100, from.y, { steps: 5 })
		await page.mouse.up()
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 100, 0)
		expect(await handShown(page, { x: from.x + 100, y: from.y })).toBe(false)
		await page.mouse.move(from.x, from.y + 40)
		await page.mouse.down()
		await page.mouse.move(from.x + 80, from.y + 80, { steps: 5 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await page.mouse.up()
	})

	test('The Hand stays while Space is held', async ({ page }) => {
		await seed(page, WORLD)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 50, from.y, { steps: 5 })
		await page.mouse.up()
		await page.mouse.down()
		await page.mouse.move(from.x + 100, from.y, { steps: 5 })
		await page.mouse.up()
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 100, 0)
		expect(await cursorAt(page, { x: from.x + 100, y: from.y })).toBe('grab')
		await page.keyboard.up('Space')
	})

	test('A repeated Space keeps the Hand', async ({ page }) => {
		await seed(page, WORLD)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await watchRepeats(page)
		await page.keyboard.down('Space')
		await page.keyboard.down('Space')
		await page.keyboard.down('Space')
		expect(await repeats(page)).toBeGreaterThan(0)
		expect(await cursorAt(page, from)).toBe('grab')
		await page.mouse.down()
		await page.mouse.move(from.x + 60, from.y, { steps: 6 })
		await page.mouse.up()
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 60, 0)
		expect(await cursorAt(page, { x: from.x + 60, y: from.y })).toBe('grab')
		await page.keyboard.up('Space')
		expect(await handShown(page, { x: from.x + 60, y: from.y })).toBe(false)
	})

	test('Focus loss turns the Hand off', async ({ page }) => {
		await seed(page, WORLD)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 50, from.y, { steps: 5 })
		// The window loses the focus; Space is released elsewhere, so no keyup reaches the page.
		await page.evaluate(() => window.dispatchEvent(new Event('blur')))
		await page.mouse.move(from.x + 90, from.y, { steps: 4 })
		await page.mouse.up()
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 50, 0)
		expect(await handShown(page, { x: from.x + 90, y: from.y })).toBe(false)
		await page.mouse.move(from.x, from.y + 40)
		await page.mouse.down()
		await page.mouse.move(from.x + 80, from.y + 80, { steps: 5 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await page.mouse.up()
		await page.keyboard.up('Space')
	})

	test('A canceled pointer ends the Hand pan', async ({ page }) => {
		await seed(page, WORLD)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 50, from.y, { steps: 5 })
		await page
			.getByTestId('board')
			.evaluate((board) =>
				board.dispatchEvent(
					new PointerEvent('pointercancel', { pointerId: 1, pointerType: 'mouse', bubbles: true }),
				),
			)
		await page.mouse.move(from.x + 120, from.y, { steps: 5 })
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 50, 0)
		await page.mouse.up()
		await page.keyboard.up('Space')
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 50, 0)
	})
})

/** Drags from a client point by `dx`, `dy` with the middle button. */
async function middleDrag(
	page: Page,
	from: { x: number; y: number },
	dx: number,
	dy: number,
): Promise<void> {
	await page.mouse.move(from.x, from.y)
	await page.mouse.down({ button: 'middle' })
	await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 })
	await page.mouse.up({ button: 'middle' })
}

test.describe('A middle-button drag pans the board', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A middle click on a shape changes nothing', async ({ page }) => {
		await seed(page, { ...WORLD, shapes: [...WORLD.shapes, postIt('P', 600, 300)] })
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		const history = await readHistory(page)
		const document = await readDocument(page)
		const at = await toScreen(page, { x: 700, y: 400 })
		await page.mouse.click(at.x, at.y, { button: 'middle' })
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await editingId(page)).toBeNull()
		expect(await readHistory(page)).toEqual(history)
		expect(await readDocument(page)).toEqual(document)
	})

	test('A middle press on a control keeps its behavior', async ({ page }) => {
		await seed(page, WORLD)
		const camera = await readCamera(page)
		const box = await page.getByTestId('zoom-in').boundingBox()
		if (!box) throw new Error('the plus button is not drawn')
		await middleDrag(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, -80, -10)
		expect(await readCamera(page)).toEqual(camera)
	})

	test('The browser does not act on a middle press over the board', async ({ page }) => {
		await seed(page, WORLD)
		await page.evaluate(() => {
			const w = window as unknown as { __middle?: [string, boolean][] }
			w.__middle = []
			for (const name of ['mousedown', 'auxclick'])
				window.addEventListener(
					name,
					(e) => {
						if ((e as MouseEvent).button !== 1) return
						setTimeout(() => w.__middle?.push([e.type, e.defaultPrevented]))
					},
					{ capture: true, passive: true },
				)
		})
		const at = await toScreen(page, EMPTY)
		await page.mouse.click(at.x, at.y, { button: 'middle' })
		const seen = () =>
			page.evaluate(() => (window as unknown as { __middle?: [string, boolean][] }).__middle ?? [])
		await expect.poll(async () => (await seen()).some(([type]) => type === 'auxclick')).toBe(true)
		for (const [, prevented] of await seen()) expect(prevented).toBe(true)
	})

	test('A middle drag pans the board in Trackpad mode', async ({ page }) => {
		await seed(page, WORLD)
		expect(await shownMode(page)).toBe('trackpad')
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.mouse.down({ button: 'middle' })
		await page.mouse.move(from.x + 120, from.y, { steps: 8 })
		expect(await drawnBrush(page)).toBeNull()
		await page.mouse.up({ button: 'middle' })
		const after = await toScreen(page, MARK)
		expect(after.x).toBeCloseTo(mark.x + 120, 0)
		expect(after.y).toBeCloseTo(mark.y, 0)
	})

	test('A middle drag pans the board in Mouse mode', async ({ page }) => {
		await seed(page, WORLD)
		await chooseMouse(page)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.mouse.down({ button: 'middle' })
		await page.mouse.move(from.x + 120, from.y, { steps: 8 })
		expect(await drawnBrush(page)).toBeNull()
		await page.mouse.up({ button: 'middle' })
		const after = await toScreen(page, MARK)
		expect(after.x).toBeCloseTo(mark.x + 120, 0)
		expect(after.y).toBeCloseTo(mark.y, 0)
	})

	test('A middle drag on a shape moves nothing', async ({ page }) => {
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		const document = await readDocument(page)
		const mark = await toScreen(page, MARK)
		await middleDrag(page, await toScreen(page, { x: 200, y: 200 }), 100, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 100, 0)
		expect(await readDocument(page)).toEqual(document)
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A middle drag shows a closed hand', async ({ page }) => {
		await seed(page, WORLD)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		const before = await cursorAt(page, from)
		await page.mouse.down({ button: 'middle' })
		await page.mouse.move(from.x + 60, from.y, { steps: 6 })
		const during = { x: from.x + 60, y: from.y }
		expect(await cursorAt(page, during)).toBe('grabbing')
		await page.mouse.up({ button: 'middle' })
		expect(await cursorAt(page, during)).toBe(before)
	})

	test('The middle drag follows the pointer at any zoom', async ({ page }) => {
		await seed(page, WORLD)
		await setCamera(page, { x: 0, y: 0, zoom: 0.5 })
		const from = await toScreen(page, IN_A)
		await middleDrag(page, from, 100, 0)
		expect((await readCamera(page)).zoom).toBe(0.5)
		const after = await toScreen(page, IN_A)
		expect(after.x).toBeCloseTo(from.x + 100, 0)
		expect(after.y).toBeCloseTo(from.y, 0)
	})

	test('A middle drag keeps an open text open', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 300)], settings: { nonOverlap: true } })
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		const mark = await toScreen(page, MARK)
		await middleDrag(page, await toScreen(page, EMPTY), 80, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 80, 0)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
	})

	test('A middle drag keeps the armed tool', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewBar')
		const mark = await toScreen(page, MARK)
		const at = await toScreen(page, EMPTY)
		await middleDrag(page, at, 60, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 60, 0)
		expect(await pressedTools(page)).toEqual(['crewBar'])
		await page.mouse.click(at.x - 200, at.y)
		const crews = (await readDocument(page)).shapes.filter((s) => s.kind === 'crewBar')
		expect(crews).toHaveLength(1)
	})
})

/** Holds Space over a client point, drags by `dx`, `dy` with the primary button, and releases both. */
async function spaceDrag(
	page: Page,
	from: { x: number; y: number },
	dx: number,
	dy: number,
): Promise<void> {
	await page.mouse.move(from.x, from.y)
	await page.keyboard.down('Space')
	await page.mouse.down()
	await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 })
	await page.mouse.up()
	await page.keyboard.up('Space')
}

/** A client point at the middle of the visible board area, whatever the camera. */
async function areaCentre(page: Page): Promise<{ x: number; y: number }> {
	const area = await page.getByTestId('board-area').boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	return { x: area.x + area.width / 2, y: area.y + area.height / 2 }
}

/** Middle-drags the board by `dx` and checks that the board point `MARK` followed it. */
async function middlePan(page: Page, dx: number): Promise<void> {
	const mark = await toScreen(page, MARK)
	await middleDrag(page, await areaCentre(page), dx, 0)
	expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + dx, 0)
}

test.describe('Navigating is camera state and never an undo step', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
	})

	test('Navigating adds no undo step', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect((await readHistory(page)).undo).toBe(1)
		await chooseMouse(page)
		await wheel(page, IN_A, { y: -100 })
		await spaceDrag(page, await areaCentre(page), 40, 20)
		await middlePan(page, 60)
		const camera = await readCamera(page)
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(100)
		expect(await readCamera(page)).toEqual(camera)
	})

	test('Navigating keeps the redo stack', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await undo(page)
		expect((await readHistory(page)).redo).toBe(1)
		await wheel(page, IN_A, { x: 20, y: 30 })
		await spaceDrag(page, await areaCentre(page), 40, 20)
		await middlePan(page, 60)
		const camera = await readCamera(page)
		expect((await readHistory(page)).redo).toBe(1)
		await redo(page)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(130)
		expect(await readCamera(page)).toEqual(camera)
	})
})
