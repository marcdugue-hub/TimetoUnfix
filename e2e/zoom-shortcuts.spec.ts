import { expect, type Page, test } from '@playwright/test'
import {
	badge,
	badgeControls,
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
	readHistory,
	readPresentation,
	seed,
	setCamera,
} from './helpers'

/**
 * Spec `zoom-controls` (change `zoom-shortcuts-fit`): the accelerator with `=`, `-` and `0` zooms
 * the board about the centre of the visible area. Each `test.describe` is a requirement, each test
 * one of its scenarios.
 */

test.use({ locale: 'en-US' })

/** Presses the accelerator of the platform with a key or a combination (`Shift+=`). */
async function accel(page: Page, keys: string): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+${keys}`)
}

test.describe('The zoom shortcuts step and reset the zoom', () => {
	test.beforeEach(async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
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
