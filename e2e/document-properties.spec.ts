import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	base,
	buildTtufx,
	click,
	drag,
	isMac,
	manifestOf,
	openEditor,
	openFile,
	openProperties,
	postIt,
	pressEscape,
	pressedTools,
	propertiesAuthor,
	propertiesButton,
	propertiesDescription,
	propertiesDialog,
	propertiesTitle,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	seed,
	selectedIds,
	wheel,
} from './helpers'

/** A file that carries the three properties: title and author in the manifest, description in the document. */
const NAMED = {
	manifest: manifestOf({ title: 'Plan 2027', author: 'Alice' }),
	document: { shapes: [], description: 'La revue de **mars**' },
}

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The Properties dialog opens from the File group', () => {
	test('The Properties button opens the dialog', async ({ page }) => {
		await openProperties(page)
		await expect(propertiesDialog(page)).toHaveAccessibleName('Properties')
		await expect(propertiesTitle(page)).toBeVisible()
		await expect(propertiesAuthor(page)).toBeVisible()
		await expect(propertiesDescription(page)).toBeVisible()
		// It is the only dialog of the page.
		await expect(page.getByRole('dialog')).toHaveCount(1)
		await expect(page.locator('dialog[open]')).toHaveCount(1)
	})

	test('The dialog shows the current values', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(NAMED), 'plan.ttufx')
		await openProperties(opened)
		await expect(propertiesTitle(opened)).toHaveValue('Plan 2027')
		await expect(propertiesAuthor(opened)).toHaveValue('Alice')
		const description = propertiesDescription(opened)
		await expect(description).toHaveText('La revue de mars')
		await expect(description.locator('strong')).toHaveText('mars')
	})

	test('A file without properties opens the dialog empty', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(), 'plan.ttufx')
		await openProperties(opened)
		await expect(propertiesTitle(opened)).toHaveValue('')
		await expect(propertiesAuthor(opened)).toHaveValue('')
		await expect(propertiesDescription(opened)).toHaveText('')
	})

	test('A second Properties command opens nothing new', async ({ page }) => {
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openProperties(page)
		await propertiesTitle(page).fill('Plan 2027')
		// The page is inert while a modal dialog is open: the command arrives as a programmatic
		// click, which is what a second press would run.
		await propertiesButton(page).dispatchEvent('click')
		await expect(page.locator('dialog[open]')).toHaveCount(1)
		await expect(propertiesTitle(page)).toHaveValue('Plan 2027')
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Escape closes the Properties dialog', async ({ page }) => {
		await openProperties(page)
		await pressEscape(page)
		await expect(propertiesDialog(page)).toBeHidden()
		await expect(propertiesButton(page)).toBeFocused()
	})

	test('The focus stays inside the Properties dialog', async ({ page }) => {
		await openProperties(page)
		const focusables = await propertiesDialog(page).evaluate((element) =>
			[...element.querySelectorAll<HTMLElement>('input, button, [contenteditable="true"]')]
				.filter((node) => node.getClientRects().length > 0)
				.map((node) => node.getAttribute('data-testid') ?? ''),
		)
		expect(focusables.length).toBeGreaterThan(1)
		const first = focusables[0] ?? ''
		const last = focusables[focusables.length - 1] ?? ''
		expect(first).toBe('properties-title')
		expect(last).toBe('properties-cancel')
		await page.getByTestId(last).focus()
		await page.keyboard.press('Tab')
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe(first)
		await page.getByTestId(first).focus()
		await page.keyboard.press('Shift+Tab')
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe(last)
	})

	test('The keyboard of the board does nothing while the Properties dialog is open', async ({
		page,
	}) => {
		await seed(page, { shapes: [base('A', 100, 100), postIt('P', 500, 100, 120, 120)] })
		await click(page, { x: 560, y: 160 })
		expect(await selectedIds(page)).toEqual(['P'])
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openProperties(page)
		await page.keyboard.press('Delete')
		await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+a`)
		await expect(propertiesDialog(page)).toBeVisible()
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Opening the Properties dialog leaves the session as it is', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), postIt('P', 500, 100, 120, 120)] })
		await click(page, { x: 560, y: 160 })
		// One step of the shapes, from a drag of the Post-it.
		await drag(page, { x: 560, y: 160 }, { x: 600, y: 180 })
		expect(await selectedIds(page)).toEqual(['P'])
		await armTool(page, 'crewBar')
		expect(await pressedTools(page)).toEqual(['crewBar'])
		await wheel(page, { x: 400, y: 300 }, { y: 80 })
		const before = await readDocument(page)
		const camera = await readCamera(page)
		const history = await readHistory(page)
		expect(history).toEqual({ undo: 1, redo: 0 })
		await openProperties(page)
		await pressEscape(page)
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await pressedTools(page)).toEqual(['crewBar'])
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual(history)
		expect(await readDocument(page)).toEqual(before)
		// Undo still reverts the step of the shapes.
		await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+z`)
		expect(await readShapes(page)).toHaveLength(before.shapes.length)
		expect((await readShape(page, 'P')).x).toBe(500)
	})
})
