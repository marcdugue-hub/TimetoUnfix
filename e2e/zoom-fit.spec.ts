import { expect, test } from '@playwright/test'
import {
	base,
	click,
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
	readDocument,
	readHistory,
	readPresentation,
	seed,
	selectedIds,
	setCamera,
} from './helpers'

/**
 * Spec `board-interaction` (change `zoom-shortcuts-fit`): Shift and 1 fits the content of the
 * page, Shift and 2 fits the selection. Each `test.describe` is a requirement, each test one of
 * its scenarios.
 */

test.use({ locale: 'en-US' })

/** Two Bases far apart: a fit has to move and zoom the camera. */
const FAR = {
	shapes: [base('A', 100, 100, 200, 200), base('B', 3000, 1800, 200, 200)],
	settings: { nonOverlap: true, guides: false },
}

test.beforeEach(async ({ page }) => {
	await installHostCommands(page)
	await openEditor(page)
})

test.describe('The fit keys are the physical keys and act on the board', () => {
	test('A fit key types in an open text', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 400, 300), base('B', 3000, 1800)],
			settings: FAR.settings,
		})
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('A')
		const camera = await readCamera(page)
		await page.keyboard.press('Shift+!')
		await page.keyboard.press('Shift+@')
		expect(await readCamera(page)).toEqual(camera)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('A!@')
	})

	test('A fit key types in a text field', async ({ page }) => {
		await seed(page, FAR)
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		const camera = await readCamera(page)
		await page.keyboard.press('Shift+!')
		expect(await readCamera(page)).toEqual(camera)
		await expect(pageNameField(page)).toHaveValue('!')
	})

	test('Another modifier is not a fit key', async ({ page }) => {
		await seed(page, FAR)
		const camera = await readCamera(page)
		const history = await readHistory(page)
		await page.keyboard.press(`${await modifier(page)}+Shift+1`)
		await page.keyboard.press('Alt+Shift+1')
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual(history)
	})

	test('The fit keys do nothing during a presentation', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: { nonOverlap: true, guides: false, transition: 'cut' },
			shapes: [
				frame({ id: 'A', x: 0, y: 0, w: 1280, h: 720, name: 'A' }),
				base('B', 5000, 3000, 200, 200),
			],
		})
		await setCamera(page, { x: 10, y: 20, zoom: 0.5 })
		const before = await readCamera(page)
		await presentShortcut(page)
		await expectShown(page, 'A')
		const view = (await readPresentation(page)).view
		await page.keyboard.press('Shift+1')
		await page.keyboard.press('Shift+2')
		expect((await readPresentation(page)).running).toBe(true)
		expect((await readPresentation(page)).view).toEqual(view)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		expect(await readCamera(page)).toEqual(before)
	})
})

test.describe('Shift and 2 fits the selection', () => {
	test('Shift and 2 with an empty selection does nothing', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100), base('B', 600, 100), base('C', 3000, 1800)],
			settings: FAR.settings,
		})
		await setCamera(page, { x: 50, y: 60, zoom: 1.3 })
		expect(await selectedIds(page)).toEqual([])
		const document = await readDocument(page)
		const history = await readHistory(page)
		await page.keyboard.press('Shift+2')
		expect(await readCamera(page)).toEqual({ x: 50, y: 60, zoom: 1.3 })
		expect(await selectedIds(page)).toEqual([])
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual(history)
	})
})
