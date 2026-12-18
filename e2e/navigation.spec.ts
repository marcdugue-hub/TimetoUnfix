import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	click,
	drag,
	eventLog,
	openEditor,
	pressedTools,
	readCamera,
	readDocument,
	readHistory,
	redo,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	undo,
	WORLD,
	wheel,
} from './helpers'
import { swipe, tabletPage } from './helpers/touch'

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
		await trackpad(page).hover()
		await expect(tooltip(page)).toHaveText('Trackpad navigation')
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
})

test.describe('The mouse and pen gestures stay the same on every device', () => {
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
