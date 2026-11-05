import { expect, test } from '@playwright/test'
import {
	backgroundToggle,
	bar,
	click,
	createShape,
	editingId,
	exportAs,
	exportButton,
	exportCancel,
	exportConfirm,
	exportDialog,
	exportShortcut,
	exportSize,
	formatOption,
	gridToggleOfExport,
	NO_SHADOWS,
	openEditor,
	openExport,
	postIt,
	pressBehaviorSwitch,
	pressEscape,
	readCamera,
	readDocument,
	readHistory,
	readShapes,
	scaleGroup,
	scaleOption,
	seed,
	selectedIds,
	setExportChoices,
	toScreen,
	undo,
} from './helpers'

test.use({ locale: 'en-US' })

const fileGroup = (page: import('@playwright/test').Page) => page.getByTestId('file-group')

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The Export button opens the Export dialog', () => {
	test('The Export button is the last of the File group and opens the dialog', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		const before = await readDocument(page)
		const history = await readHistory(page)
		const ids = await fileGroup(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// Change `top-bar-tidy`: Export is still right of Properties, and Help closes the group.
		expect(ids.slice(-3)).toEqual(['properties-button', 'export-button', 'help-button'])
		await exportButton(page).click()
		await expect(exportDialog(page)).toBeVisible()
		await expect(page.getByRole('dialog')).toHaveCount(1)
		await expect(exportDialog(page)).toHaveAccessibleName('Export')
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})

	test('The shortcut opens the dialog', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		// A listener added after the page's own sees whether the page kept the browser from acting.
		await page.evaluate(() => {
			window.addEventListener('keydown', (e) => {
				if (e.shiftKey && e.key.toLowerCase() === 'x') {
					;(window as unknown as { __prevented: boolean }).__prevented = e.defaultPrevented
				}
			})
		})
		await exportShortcut(page)
		await expect(exportDialog(page)).toBeVisible()
		expect(
			await page.evaluate(() => (window as unknown as { __prevented?: boolean }).__prevented),
		).toBe(true)
	})

	test('An empty document disables the button', async ({ page }) => {
		await expect(exportButton(page)).toBeDisabled()
		// The accessible name stays the command; the tooltip says that there is nothing to export.
		await expect(exportButton(page)).toHaveAttribute('aria-label', 'Export')
		await exportButton(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Nothing to export')
		await exportShortcut(page)
		await expect(exportDialog(page)).toHaveCount(0)
		await exportButton(page).click({ force: true })
		await expect(exportDialog(page)).toHaveCount(0)
	})

	test('The button is enabled with the first shape', async ({ page }) => {
		await expect(exportButton(page)).toBeDisabled()
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await expect(exportButton(page)).toBeEnabled()
		await undo(page)
		await expect(exportButton(page)).toBeDisabled()
	})

	test('Escape closes the dialog and writes nothing', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		const before = await readDocument(page)
		const downloads: string[] = []
		page.on('download', (d) => downloads.push(d.suggestedFilename()))
		await openExport(page)
		await pressEscape(page)
		await expect(exportDialog(page)).toBeHidden()
		await expect(exportButton(page)).toBeFocused()
		expect(downloads).toEqual([])
		expect(await readDocument(page)).toEqual(before)
	})

	test('Cancel closes the dialog and writes nothing', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		const downloads: string[] = []
		page.on('download', (d) => downloads.push(d.suggestedFilename()))
		await openExport(page)
		await setExportChoices(page, { format: 'png', scale: 4 })
		await exportCancel(page).click()
		await expect(exportDialog(page)).toBeHidden()
		expect(downloads).toEqual([])
		expect((await readDocument(page)).export).toBeUndefined()
	})

	test('The dialog is operable with the keyboard', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await openExport(page)
		const focusId = () =>
			page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? 'nothing')
		// The last control is the Export button of the dialog; Tab goes on to the first control.
		await exportConfirm(page).focus()
		const last = await focusId()
		await page.keyboard.press('Tab')
		const first = await focusId()
		expect(first).not.toBe(last)
		expect(first).toMatch(/^export-/)
		await page.keyboard.press('Shift+Tab')
		expect(await focusId()).toBe(last)
		// Every step stays inside the dialog.
		for (let i = 0; i < 12; i++) {
			await page.keyboard.press('Tab')
			expect(
				await page.evaluate(
					() => !!document.activeElement?.closest('[data-testid="export-dialog"]'),
				),
			).toBe(true)
		}
		for (let i = 0; i < 12; i++) {
			await page.keyboard.press('Shift+Tab')
			expect(
				await page.evaluate(
					() => !!document.activeElement?.closest('[data-testid="export-dialog"]'),
				),
			).toBe(true)
		}
	})

	test('A second Export command changes nothing', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await openExport(page)
		await exportShortcut(page)
		await expect(page.getByRole('dialog')).toHaveCount(1)
		await expect(exportDialog(page)).toHaveCount(1)
	})

	test('The command ends an open text edit', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Alpha')
		await exportButton(page).click()
		expect(await editingId(page)).toBeNull()
		expect((await readShapes(page))[0]?.text).toContain('Alpha')
		await expect(exportDialog(page)).toBeVisible()
	})

	test('The key works while a text is open', async ({ page }) => {
		// The key is no shortcut of the text editor (Cmd/Ctrl+Shift+X): it ends the edit and opens
		// the dialog, and the text is kept.
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Alpha')
		await exportShortcut(page)
		await expect(exportDialog(page)).toBeVisible()
		expect(await editingId(page)).toBeNull()
		expect((await readShapes(page))[0]?.text).toContain('Alpha')
	})

	test('Opening the dialog leaves the selection and the camera as they are', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await click(page, { x: 400, y: 320 })
		const selection = await selectedIds(page)
		const camera = await readCamera(page)
		await openExport(page)
		await pressEscape(page)
		expect(await selectedIds(page)).toEqual(selection)
		expect(await readCamera(page)).toEqual(camera)
	})
})

test.describe('The Export dialog offers the format, the scale, the background and the grid', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
	})

	test('The defaults of a document without a choice', async ({ page }) => {
		await openExport(page)
		await expect(formatOption(page, 'svg')).toBeChecked()
		await expect(formatOption(page, 'png')).not.toBeChecked()
		await expect(backgroundToggle(page)).toHaveAttribute('aria-checked', 'true')
		await expect(gridToggleOfExport(page)).toHaveAttribute('aria-checked', 'false')
		await expect(scaleGroup(page)).toHaveCount(0)
		await expect(exportSize(page)).toHaveCount(0)
	})

	test('The scale is shown for PNG only', async ({ page }) => {
		await openExport(page)
		await formatOption(page, 'png').check()
		await expect(scaleGroup(page)).toBeVisible()
		await expect(scaleOption(page, 1)).toBeVisible()
		await expect(scaleOption(page, 2)).toBeChecked()
		await expect(scaleOption(page, 4)).toBeVisible()
		await formatOption(page, 'svg').check()
		await expect(scaleGroup(page)).toHaveCount(0)
	})

	test('The toggles change their state', async ({ page }) => {
		await openExport(page)
		await backgroundToggle(page).click()
		await gridToggleOfExport(page).click()
		await expect(backgroundToggle(page)).toHaveAttribute('aria-checked', 'false')
		await expect(gridToggleOfExport(page)).toHaveAttribute('aria-checked', 'true')
		await expect(backgroundToggle(page)).toHaveAttribute('role', 'switch')
		await expect(gridToggleOfExport(page)).toHaveAttribute('role', 'switch')
	})

	test('The grid starts from the grid setting of the document', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await openExport(page)
		await expect(gridToggleOfExport(page)).toHaveAttribute('aria-checked', 'true')
		await pressEscape(page)
		await pressBehaviorSwitch(page, 'grid-toggle')
		await openExport(page)
		await expect(gridToggleOfExport(page)).toHaveAttribute('aria-checked', 'false')
	})

	test('The size of a PNG is shown', async ({ page }) => {
		// A 336 by 136 shape with the shadows off: the box is 400 by 200 with the margin.
		await seed(page, { shapes: [bar('A', undefined, 100, 100, 336, 136)], settings: NO_SHADOWS })
		await openExport(page)
		await formatOption(page, 'png').check()
		await expect(exportSize(page)).toContainText('800 × 400 px')
		await scaleOption(page, 4).check()
		await expect(exportSize(page)).toContainText('1600 × 800 px')
		await scaleOption(page, 1).check()
		await expect(exportSize(page)).toContainText('400 × 200 px')
	})

	test('Changing a choice changes nothing but the dialog', async ({ page }) => {
		const before = await readDocument(page)
		await openExport(page)
		await setExportChoices(page, { format: 'png', scale: 4, background: false, grid: true })
		expect(await readDocument(page)).toEqual(before)
		await expect(exportConfirm(page)).toBeEnabled()
	})
})

test.describe('The choices of the dialog are kept in the document', () => {
	test('A confirmed change is remembered by the dialog', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exportAs(page, { format: 'png', scale: 4, background: false, grid: true })
		await openExport(page)
		await expect(formatOption(page, 'png')).toBeChecked()
		await expect(scaleOption(page, 4)).toBeChecked()
		await expect(backgroundToggle(page)).toHaveAttribute('aria-checked', 'false')
		await expect(gridToggleOfExport(page)).toHaveAttribute('aria-checked', 'true')
		expect((await readDocument(page)).export).toEqual({
			format: 'png',
			scale: 4,
			background: false,
			grid: true,
		})
	})

	test('Confirming the values it started with records nothing', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exportAs(page)
		expect((await readDocument(page)).export).toBeUndefined()
	})

	test('Recording the choices is not an undo step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		expect((await readHistory(page)).undo).toBe(1)
		await exportAs(page, { format: 'png' })
		// The export is no step of the history.
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		expect((await readHistory(page)).undo).toBe(0)
		expect((await readDocument(page)).export?.format).toBe('png')
	})
})

test.describe('The Export command meets the other dialogs and modes', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
	})

	test('The key does nothing while the Help dialog is open', async ({ page }) => {
		await page.getByTestId('help-button').click()
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		await exportShortcut(page)
		await expect(exportDialog(page)).toHaveCount(0)
		await expect(page.getByRole('dialog')).toHaveCount(1)
	})

	test('The key does nothing while the Properties dialog is open', async ({ page }) => {
		await page.getByTestId('properties-button').click()
		await expect(page.getByTestId('properties-dialog')).toBeVisible()
		await exportShortcut(page)
		await expect(exportDialog(page)).toHaveCount(0)
		await expect(page.getByRole('dialog')).toHaveCount(1)
	})

	test('The laser pointer mode is left as it is by an export', async ({ page }) => {
		await page.getByTestId('laser-tile').click()
		const laser = () => page.evaluate(() => window.__e2e?.laser().on)
		expect(await laser()).toBe(true)
		// The mode owns the keyboard: the key does nothing, and the mode stays on.
		await exportShortcut(page)
		await expect(exportDialog(page)).toHaveCount(0)
		expect(await laser()).toBe(true)
		// A press on the top toolbar leaves the mode and acts (`laser-pointer`): the button leaves it
		// and opens the dialog, and nothing else of the page is changed.
		const before = await readDocument(page)
		await exportButton(page).click()
		await expect(exportDialog(page)).toBeVisible()
		expect(await laser()).toBe(false)
		await pressEscape(page)
		await expect(exportDialog(page)).toBeHidden()
		expect(await readDocument(page)).toEqual(before)
	})
})
