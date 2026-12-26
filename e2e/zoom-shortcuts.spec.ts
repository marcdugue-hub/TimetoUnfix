import { expect, type Page, test } from '@playwright/test'
import {
	badge,
	badgeControls,
	base,
	click,
	drag,
	editingId,
	editorText,
	expectShown,
	frame,
	installHostCommands,
	modifier,
	openEditor,
	openPageList,
	pageNameField,
	pageRow,
	postIt,
	presentShortcut,
	readCamera,
	readHistory,
	readPresentation,
	readShape,
	redo,
	seed,
	selectedIds,
	setCamera,
	undo,
	WORLD,
} from './helpers'

/**
 * Spec `zoom-controls` (change `zoom-shortcuts-fit`): the accelerator with `=`, `-` and `0` zooms
 * the board about the centre of the visible area. Each `test.describe` is a requirement, each test
 * one of its scenarios.
 */

test.use({ locale: 'en-US' })

const level = (page: Page) => page.getByTestId('zoom-level')
const plus = (page: Page) => page.getByTestId('zoom-in')

/** The document point under the centre of the visible board area. */
async function centreInDocument(page: Page): Promise<{ x: number; y: number }> {
	const area = await page.getByTestId('board-area').boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	const camera = await readCamera(page)
	return {
		x: camera.x + area.width / 2 / camera.zoom,
		y: camera.y + area.height / 2 / camera.zoom,
	}
}

/** Presses the accelerator of the platform with a key or a combination (`Shift+=`). */
async function accel(page: Page, keys: string): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+${keys}`)
}

test.describe('The zoom shortcuts step and reset the zoom', () => {
	test.beforeEach(async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
	})

	test('The accelerator and equals zoom in', async ({ page }) => {
		await accel(page, '=')
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
		await expect(level(page)).toHaveText('110 %')
	})

	test('The accelerator and plus zoom in', async ({ page }) => {
		await accel(page, 'Shift+=')
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
	})

	test('The accelerator and minus zoom out', async ({ page }) => {
		await accel(page, '-')
		expect((await readCamera(page)).zoom).toBeCloseTo(0.9, 10)
		await expect(level(page)).toHaveText('90 %')
	})

	test('A shortcut step rounds as the buttons do', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.58 })
		await accel(page, '=')
		expect((await readCamera(page)).zoom).toBeCloseTo(0.7, 10)
	})

	test('The accelerator and zero set 100 %', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.87 })
		await accel(page, '0')
		expect((await readCamera(page)).zoom).toBe(1)
		await expect(level(page)).toHaveText('100 %')
	})

	test('A shortcut keeps the centre of the visible area', async ({ page }) => {
		await setCamera(page, { x: 300, y: 200, zoom: 0.8 })
		const centre = await centreInDocument(page)
		for (const keys of ['=', '-', '0']) {
			await accel(page, keys)
			const now = await centreInDocument(page)
			expect(now.x, keys).toBeCloseTo(centre.x, 6)
			expect(now.y, keys).toBeCloseTo(centre.y, 6)
		}
		expect((await readCamera(page)).zoom).toBe(1)
	})

	test('The shortcuts stop at the bounds', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.1 })
		await accel(page, '-')
		expect((await readCamera(page)).zoom).toBeCloseTo(0.05, 10)
		const atMin = await readCamera(page)
		await accel(page, '-')
		expect(await readCamera(page)).toEqual(atMin)
		await setCamera(page, { x: 0, y: 0, zoom: 7.9 })
		await accel(page, '=')
		expect((await readCamera(page)).zoom).toBeCloseTo(8, 10)
		const atMax = await readCamera(page)
		await accel(page, '=')
		expect(await readCamera(page)).toEqual(atMax)
	})

	test('The shortcuts work with a button of the page focused', async ({ page }) => {
		await plus(page).focus()
		await expect(plus(page)).toBeFocused()
		await accel(page, '-')
		expect((await readCamera(page)).zoom).toBeCloseTo(0.9, 10)
		await expect(plus(page)).toBeFocused()
	})

	test('The browser does not zoom the page', async ({ page }) => {
		// A listener added after the page's own sees whether the page cancelled the event.
		await page.evaluate(() => {
			const w = window as unknown as { __cancelled: boolean[] }
			w.__cancelled = []
			window.addEventListener('keydown', (e) => w.__cancelled.push(e.defaultPrevented))
		})
		const modifierKey = await modifier(page)
		const zooms: number[] = []
		for (const keys of ['=', '-', '0']) {
			await page.keyboard.press(`${modifierKey}+${keys}`)
			zooms.push((await readCamera(page)).zoom)
		}
		const cancelled = await page.evaluate(
			() => (window as unknown as { __cancelled: boolean[] }).__cancelled,
		)
		// The press of the modifier itself is no zoom key; the three keys after it are cancelled.
		expect(cancelled.slice(-1)).toEqual([true])
		expect(cancelled.filter((c) => c)).toHaveLength(3)
		expect(zooms[0]).toBeCloseTo(1.1, 10)
		expect(zooms[1]).toBeCloseTo(1, 10)
		expect(zooms[2]).toBe(1)
	})

	test('An open text keeps the keys', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 300)], settings: { nonOverlap: true } })
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		expect(await editingId(page)).toBe('P')
		await accel(page, '=')
		await accel(page, '0')
		expect((await readCamera(page)).zoom).toBe(1)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
	})

	test('A text field keeps the keys', async ({ page }) => {
		await seed(page, {
			shapes: [badge('S', 600, 400, { number: 1 })],
			settings: { nonOverlap: true, guides: false },
		})
		// The name field of the page control.
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		await accel(page, '=')
		await accel(page, '-')
		expect((await readCamera(page)).zoom).toBe(1)
		await page.keyboard.press('Escape')
		await expect(pageNameField(page)).toHaveCount(0)
		// The number field of a badge.
		await click(page, { x: 614, y: 414 })
		await badgeControls(page).input.click()
		await expect(badgeControls(page).input).toBeFocused()
		await accel(page, '=')
		await accel(page, '-')
		expect((await readCamera(page)).zoom).toBe(1)
	})

	test('Another modifier is not a zoom shortcut', async ({ page }) => {
		await seed(page, { shapes: [base('A', 300, 300)], settings: { nonOverlap: true } })
		const history = await readHistory(page)
		await accel(page, 'Alt+=')
		await page.keyboard.press('Alt+-')
		expect((await readCamera(page)).zoom).toBe(1)
		expect(await readHistory(page)).toEqual(history)
	})

	test('A presentation leaves the camera alone', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: { nonOverlap: true, guides: false, transition: 'cut' },
			shapes: [frame({ id: 'A', x: 0, y: 0, w: 1280, h: 720, name: 'A' })],
		})
		await setCamera(page, { x: 10, y: 20, zoom: 0.5 })
		const before = await readCamera(page)
		await presentShortcut(page)
		await expectShown(page, 'A')
		const view = (await readPresentation(page)).view
		await accel(page, '=')
		await accel(page, '-')
		await accel(page, '0')
		expect((await readPresentation(page)).running).toBe(true)
		expect((await readPresentation(page)).view).toEqual(view)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		expect(await readCamera(page)).toEqual(before)
	})
})

test.describe('The zoom shortcuts step and reset the zoom', () => {
	test.beforeEach(async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
	})

	test('A shortcut adds no undo step', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, { x: 100, y: 200 }, { x: 130, y: 200 })
		expect((await readHistory(page)).undo).toBe(1)
		await accel(page, '=')
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
	})

	test('A shortcut keeps the redo stack and the selection', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, { x: 100, y: 200 }, { x: 130, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await undo(page)
		expect((await readHistory(page)).redo).toBe(1)
		await accel(page, '=')
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
		await accel(page, '0')
		expect((await readHistory(page)).redo).toBe(1)
		expect(await selectedIds(page)).toEqual(['A'])
		await redo(page)
		expect((await readShape(page, 'A')).x).toBe(130)
		expect(await selectedIds(page)).toEqual(['A'])
		expect((await readCamera(page)).zoom).toBe(1)
	})
})
