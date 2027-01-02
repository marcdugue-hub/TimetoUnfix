import { expect, type Page, test } from '@playwright/test'
import { scanSvg } from '../../apps/editor/src/app/export/svg'
import {
	allPagesCheckbox,
	backgroundToggle,
	bar,
	base,
	rect as box160,
	buildTtufx,
	chooseLanguage,
	click,
	createPage,
	createShape,
	currentPage,
	curveAB,
	decodePng,
	deletePage,
	editingId,
	elbowAB,
	exportAs,
	exportButton,
	exportCancel,
	exportConfirm,
	exportDialog,
	exportShortcut,
	exportSize,
	formatOption,
	frame,
	frameChoice,
	freeText,
	gridToggleOfExport,
	type HeadWord,
	connector as joint,
	labelGaps,
	NO_SHADOWS,
	openEditor,
	openExport,
	openFile,
	paged,
	pagedWithBackgrounds,
	pagesNamed,
	pixelsOf,
	postIt,
	pressBehaviorSwitch,
	pressEscape,
	readCamera,
	readDocument,
	readHistory,
	readShapes,
	redo,
	SPEC_PATH,
	scaleGroup,
	scaleOption,
	scopeOption,
	seed,
	selectedIds,
	setCamera,
	setExportChoices,
	svgQuery,
	svgText,
	switchPage,
	toScreen,
	undo,
} from './helpers'

test.use({ locale: 'en-US' })

const fileGroup = (page: import('@playwright/test').Page) => page.getByTestId('file-group')

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The Export button and its shortcut open the Export dialog from any page', () => {
	test('The Export button sits between Properties and Help and opens the dialog', async ({
		page,
	}) => {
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

	test('An empty page keeps the button enabled', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await expect(exportButton(page)).toBeEnabled()
		const first = await currentPage(page)
		await createPage(page)
		const second = await currentPage(page)
		expect(second).not.toBe(first)
		expect(await readShapes(page)).toEqual([])
		await expect(exportButton(page)).toBeEnabled()
		await exportButton(page).hover()
		await expect(page.getByRole('tooltip')).toBeVisible()
		await expect(page.getByRole('tooltip')).not.toHaveText('Nothing to export')
		await exportShortcut(page)
		await expect(exportDialog(page)).toBeVisible()
		expect(await currentPage(page)).toBe(second)
	})

	test('Every page empty disables the button', async ({ page }) => {
		await seed(
			page,
			paged(
				[
					frame({ id: 'F1', x: 0, y: 0, name: 'Intro' }),
					frame({ id: 'F2', x: 2000, y: 0, name: 'Detail' }),
				],
				[{ id: 'p2', name: 'Page 2', shapes: [] }],
			),
		)
		await switchPage(page, 'p2')
		for (const id of ['p2', 'page-0']) {
			await switchPage(page, id)
			expect(await currentPage(page)).toBe(id)
			await expect(exportButton(page)).toBeDisabled()
			await exportButton(page).hover()
			await expect(page.getByRole('tooltip')).toHaveText('Nothing to export')
			await exportShortcut(page)
			await expect(exportDialog(page)).toHaveCount(0)
			// Move the pointer away so that the tooltip of the next page is shown afresh.
			await page.mouse.move(600, 500)
		}
	})

	test('Deleting the last page that holds a shape disables the button', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B'], [[bar('A1', undefined, 100, 200, 300, 44)], []]))
		await switchPage(page, 'p2')
		expect(await currentPage(page)).toBe('p2')
		await expect(exportButton(page)).toBeEnabled()
		await deletePage(page, 'p1')
		expect((await readDocument(page)).pages?.map((p) => p.id)).toEqual(['p2'])
		await expect(exportButton(page)).toBeDisabled()
		await undo(page)
		expect((await readDocument(page)).pages?.map((p) => p.id)).toEqual(['p1', 'p2'])
		await expect(exportButton(page)).toBeEnabled()
		await redo(page)
		expect((await readDocument(page)).pages?.map((p) => p.id)).toEqual(['p2'])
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
		await expect(allPagesCheckbox(page)).not.toBeChecked()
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

	test('The scope starts on the whole drawing', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 100, 100, 300, 44),
			],
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 2, y: 200 })
		await openExport(page)
		await expect(scopeOption(page, 'page')).toBeChecked()
		await scopeOption(page, 'frame').check()
		await exportCancel(page).click()
		await openExport(page)
		await expect(scopeOption(page, 'page')).toBeChecked()
		await exportCancel(page).click()
		expect(JSON.stringify((await readDocument(page)).export ?? {})).not.toContain('scope')
	})

	test('The Selection scope needs a selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		await openExport(page)
		await expect(scopeOption(page, 'selection')).toBeDisabled()
		await exportCancel(page).click()
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 400, y: 400 })
		await openExport(page)
		await expect(scopeOption(page, 'selection')).toBeEnabled()
	})

	test('The Frame scope needs a frame on the page', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)] })
		await openExport(page)
		await expect(scopeOption(page, 'frame')).toBeDisabled()
	})

	test('The frames are listed in the order of the page', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F1', x: 0, y: 0, name: 'Intro' }),
				frame({ id: 'F2', x: 2000, y: 0, name: 'Detail' }),
				frame({ id: 'F3', x: 4000, y: 0, name: 'End' }),
				// A page of frames only has nothing to export: a Post-it keeps the button enabled.
				postIt('P', 300, 300),
			],
		})
		await openExport(page)
		await scopeOption(page, 'frame').check()
		const names = await frameChoice(page)
			.locator('option')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent))
		expect(names).toEqual(['Intro', 'Detail', 'End'])
		await expect(frameChoice(page)).toHaveValue('F1')
	})

	test('The Frame scope preselects the selected frame', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F1', x: 0, y: 0, w: 640, h: 360, name: 'Intro' }),
				frame({ id: 'F2', x: 0, y: 400, w: 640, h: 360, name: 'Detail' }),
				postIt('P', 1000, 300),
			],
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 2, y: 600 })
		expect(await selectedIds(page)).toEqual(['F2'])
		await openExport(page)
		await scopeOption(page, 'frame').check()
		await expect(frameChoice(page)).toHaveValue('F2')
	})

	test('The size follows the scope', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 2000, 100, 300, 44),
			],
		})
		await openExport(page)
		await formatOption(page, 'png').check()
		await scaleOption(page, 2).check()
		await scopeOption(page, 'frame').check()
		await expect(exportSize(page)).toContainText('2560')
		await expect(exportSize(page)).toContainText('1440')
	})

	test('Another scope disables All pages', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B'], [[postIt('P', 300, 300)], [postIt('Q', 300, 300)]]))
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 400, y: 400 })
		await openExport(page)
		await allPagesCheckbox(page).check()
		await scopeOption(page, 'selection').check()
		await expect(allPagesCheckbox(page)).not.toBeChecked()
		await expect(allPagesCheckbox(page)).toBeDisabled()
		await scopeOption(page, 'page').check()
		await expect(allPagesCheckbox(page)).toBeEnabled()
	})

	test('The All pages checkbox follows the language', async ({ page }) => {
		/** Whether the checkbox comes after the Grid toggle in the dialog. */
		const afterGrid = () =>
			page.evaluate(() => {
				const grid = document.querySelector('[data-testid="export-grid"]')
				const all = document.querySelector('[data-testid="export-all-pages"]')
				return (
					!!grid &&
					!!all &&
					!!(grid.compareDocumentPosition(all) & Node.DOCUMENT_POSITION_FOLLOWING)
				)
			})
		await chooseLanguage(page, 'fr')
		await openExport(page)
		await expect(allPagesCheckbox(page)).not.toBeChecked()
		await expect(
			page.getByRole('checkbox', { name: 'Toutes les pages', exact: true }),
		).toBeVisible()
		expect(await afterGrid()).toBe(true)
		await exportCancel(page).click()
		await expect(exportDialog(page)).toBeHidden()
		await chooseLanguage(page, 'en')
		await openExport(page)
		await expect(page.getByRole('checkbox', { name: 'All pages', exact: true })).not.toBeChecked()
		expect(await afterGrid()).toBe(true)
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

// ------------------------------------------ the vertical alignment is exported (text-vertical-align)

test.describe('The vertical alignment of a label is exported', () => {
	const BASE = {
		id: 'A',
		kind: 'baseStronglyAligned',
		x: 100,
		y: 100,
		w: 416,
		h: 400,
		text: 'Payments',
	}
	const TURF = { id: 'T', kind: 'turfTeamOfTeams', x: 100, y: 100, w: 594, h: 112, text: 'Field' }

	/**
	 * The space between the text frame of a shape and its lines, read in an exported SVG file the
	 * way a browser draws it: the file is mounted off screen, the frame is the `foreignObject` of
	 * the label and the lines are the blocks of its text. Document units (the file is not scaled).
	 */
	async function fileGaps(
		page: import('@playwright/test').Page,
		text: string,
		id: string,
	): Promise<{ top: number; bottom: number }> {
		return page.evaluate(
			([source, shapeId]) => {
				const host = document.createElement('div')
				host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden'
				host.innerHTML = source as string
				document.body.append(host)
				try {
					const group = host.querySelector(`[data-shape-id="${shapeId}"]`)
					const frame = group?.querySelector('foreignObject')
					const rich = group?.querySelector('.rich-text')
					if (!frame || !rich) throw new Error(`no label in the file for ${shapeId}`)
					const f = frame.getBoundingClientRect()
					let top = Number.POSITIVE_INFINITY
					let bottom = Number.NEGATIVE_INFINITY
					for (const block of rich.children) {
						const r = block.getBoundingClientRect()
						top = Math.min(top, r.top)
						bottom = Math.max(bottom, r.bottom)
					}
					return { top: top - f.top, bottom: f.bottom - bottom }
				} finally {
					host.remove()
				}
			},
			[text, id] as const,
		)
	}

	async function svgOf(page: import('@playwright/test').Page, shape: object): Promise<string> {
		await seed(page, { shapes: [shape as never], settings: NO_SHADOWS })
		return svgText(await exportAs(page, { format: 'svg' }))
	}

	test('The SVG draws the label at the bottom', async ({ page }) => {
		const top = await fileGaps(page, await svgOf(page, BASE), 'A')
		const bottom = await fileGaps(
			page,
			await svgOf(page, { ...BASE, verticalAlign: 'bottom' }),
			'A',
		)
		// The last line ends at the bottom of the area less the padding of the kind.
		expect(Math.abs(bottom.bottom - top.top)).toBeLessThanOrEqual(1)
		expect(bottom.top).toBeGreaterThan(top.top + 20)
	})

	test('The SVG draws the label in the middle', async ({ page }) => {
		const gaps = await fileGaps(page, await svgOf(page, { ...TURF, verticalAlign: 'middle' }), 'T')
		expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(1)
		expect(gaps.top).toBeGreaterThan(10)
	})

	test('The file agrees with the board', async ({ page }) => {
		const shapes = [
			{ ...TURF, verticalAlign: 'bottom' },
			{
				id: 'F',
				kind: 'forumRegional',
				x: 100,
				y: 300,
				w: 143,
				h: 226,
				text: 'Plan',
				verticalAlign: 'bottom',
			},
			{
				id: 'E',
				kind: 'crewExperience',
				x: 400,
				y: 300,
				w: 56,
				h: 266,
				text: 'Plan',
				verticalAlign: 'bottom',
			},
		]
		for (const shape of shapes) {
			await seed(page, { shapes: [shape as never], settings: NO_SHADOWS })
			const board = await labelGaps(page, shape.id)
			const file = await fileGaps(page, svgText(await exportAs(page, { format: 'svg' })), shape.id)
			expect(file.top, shape.id).toBeCloseTo(board.top, 0)
			expect(file.bottom, shape.id).toBeCloseTo(board.bottom, 0)
		}
	})

	test('The PNG shows the alignment', async ({ page }) => {
		await seed(page, { shapes: [{ ...BASE, verticalAlign: 'bottom' }], settings: NO_SHADOWS })
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [vx, vy] = (/viewBox="(-?[\d.]+) (-?[\d.]+) /.exec(svg) ?? []).slice(1).map(Number)
		const file = await exportAs(page, { format: 'png', scale: 1 })
		const image = await decodePng(page, file.bytes)
		// The default area of the Base is (100, 50) from its origin, 216 by 70: its upper half and
		// its lower half, in the pixels of the file.
		const left = 100 + 100 - (vx ?? 0)
		const top = 100 + 50 - (vy ?? 0)
		const darkRows = (from: number, to: number) => {
			let count = 0
			for (let y = from; y < to; y++) {
				for (let x = left; x < left + 216; x++) {
					const at = (y * image.w + x) * 4
					if ((image.data[at] ?? 255) < 100 && (image.data[at + 3] ?? 0) > 200) count++
				}
			}
			return count
		}
		expect(darkRows(top, top + 35)).toBe(0)
		expect(darkRows(top + 35, top + 70)).toBeGreaterThan(20)
	})

	test('A document with no alignment is exported as before', async ({ page }) => {
		await page.clock.setFixedTime(new Date('2026-03-01T10:00:00Z'))
		await seed(page, {
			shapes: [
				{ ...BASE, id: 'A', x: 100, y: 100 },
				{ id: 'C', kind: 'crewGovernance', x: 600, y: 100, w: 452, h: 44, text: 'Ops' },
				{ ...TURF, x: 100, y: 600 },
			],
			settings: NO_SHADOWS,
		})
		const first = svgText(await exportAs(page, { format: 'svg' }))
		const second = svgText(await exportAs(page, { format: 'svg' }))
		expect(second).toBe(first)
		expect(first).not.toContain('verticalAlign')
		for (const id of ['A', 'C', 'T']) {
			const gaps = await fileGaps(page, first, id)
			expect(gaps.top, id).toBeLessThan(12)
			expect(gaps.bottom, id).toBeGreaterThan(gaps.top)
		}
	})

	test('A text box and an alignment export together', async ({ page }) => {
		const textBox = { x: 0.1, y: 0.1, w: 0.5, h: 52 / 112 }
		const gaps = await fileGaps(
			page,
			await svgOf(page, { ...TURF, textBox, verticalAlign: 'middle' }),
			'T',
		)
		expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(1)
	})
})

// ------------------------------------------------------------- the free shapes (shapes-core)

test.describe('The free shapes are in the file', () => {
	const FOUR = [
		{ id: 'O', kind: 'shapeOval', x: 100, y: 100, w: 160, h: 100 },
		{ id: 'R', kind: 'shapeRect', x: 300, y: 100, w: 160, h: 100 },
		{ id: 'D', kind: 'shapeDiamond', x: 500, y: 100, w: 140, h: 100 },
		{ id: 'T', kind: 'shapeTriangle', x: 700, y: 100, w: 120, h: 104 },
	]

	/** The four numbers of the view box of a file. */
	const viewBoxOf = (svg: string) =>
		(/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').trim().split(/\s+/).map(Number)

	test('The four free shapes are in the SVG', async ({ page }) => {
		await seed(page, { shapes: FOUR, settings: NO_SHADOWS })
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const bodies = await svgQuery(page, svg, '[data-shape-id] [data-part="body"]')
		expect(bodies.map((b) => b.tag)).toEqual(['ellipse', 'rect', 'polygon', 'polygon'])
		expect((bodies[2]?.attrs.points ?? '').trim().split(/\s+/)).toHaveLength(4)
		expect((bodies[3]?.attrs.points ?? '').trim().split(/\s+/)).toHaveLength(3)
		for (const b of bodies) {
			expect(b.attrs.stroke).toBe('#000000')
			expect(b.attrs.fill).toBe('#ffffff')
		}
		const groups = await svgQuery(page, svg, '[data-shape-id]')
		expect(groups.map((g) => g.attrs['data-shape-id'])).toEqual(['O', 'R', 'D', 'T'])
		// The box of the four shapes, (100, 100) to (820, 204), plus 32 on each side.
		expect(viewBoxOf(svg)).toEqual([68, 68, 784, 168])
	})

	test('The label of a free shape is exported as text', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'D', kind: 'shapeDiamond', x: 300, y: 300, w: 140, h: 100, text: '::center:: Go' },
			],
			settings: NO_SHADOWS,
		})
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const labels = await svgQuery(page, svg, '[data-shape-id="D"] [data-part="label"]')
		expect(labels).toHaveLength(1)
		expect(labels[0]?.text).toContain('Go')
		// The label is drawn in the inscribed area of the diamond, as on the board.
		expect(labels[0]?.attrs).toMatchObject({ x: '35', y: '25', width: '70', height: '50' })
	})

	test('The style of a free shape is exported', async ({ page }) => {
		const bytes = buildTtufx({
			document: {
				shapes: [
					{
						id: 'R',
						kind: 'shapeRect',
						x: 300,
						y: 300,
						w: 160,
						h: 100,
						stroke: '#0470a5',
						dash: 'dashed',
						radius: 12,
					},
				],
			} as never,
		})
		const opened = await openFile(page, bytes)
		const svg = svgText(await exportAs(opened, { format: 'svg' }))
		const [body] = await svgQuery(opened, svg, '[data-shape-id="R"] [data-part="body"]')
		expect(body?.attrs.stroke).toBe('#0470a5')
		expect(body?.attrs['stroke-dasharray']).toMatch(/\d/)
		expect(body?.attrs.rx).toBe('12')
	})

	test('The PNG shows a free shape', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100 }],
			settings: NO_SHADOWS,
		})
		const file = await exportAs(page, { format: 'png', scale: 1, background: true })
		const image = await decodePng(page, file.bytes)
		const at = (x: number, y: number) => {
			const i = (y * image.w + x) * 4
			return [image.data[i], image.data[i + 1], image.data[i + 2]]
		}
		// The rectangle starts 32 pixels in: its centre is white, its left edge is dark.
		expect(at(32 + 80, 32 + 50)).toEqual([255, 255, 255])
		expect(Math.max(...(at(32, 32 + 50) as number[]))).toBeLessThan(100)
		expect(at(0, 0)).toEqual([0xf2, 0xf2, 0xf2])
	})

	test('A turned triangle is exported turned', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'T', kind: 'shapeTriangle', x: 400, y: 300, w: 120, h: 104, angle: 90 }],
			settings: NO_SHADOWS,
		})
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [group] = await svgQuery(page, svg, '[data-shape-id="T"]')
		expect(group?.attrs.transform ?? '').toMatch(/rotate\(90\)/)
		// The turned box: from the origin (400, 300), 120 down and 104 to the left.
		const [vx, vy, vw, vh] = viewBoxOf(svg) as [number, number, number, number]
		const corners = [
			{ x: 400, y: 300 },
			{ x: 400, y: 420 },
			{ x: 296, y: 300 },
			{ x: 296, y: 420 },
		]
		for (const c of corners) {
			expect(c.x - vx).toBeGreaterThanOrEqual(32 - 0.01)
			expect(c.y - vy).toBeGreaterThanOrEqual(32 - 0.01)
			expect(vx + vw - c.x).toBeGreaterThanOrEqual(32 - 0.01)
			expect(vy + vh - c.y).toBeGreaterThanOrEqual(32 - 0.01)
		}
	})
})

test.describe('Every style of a free shape is exported as drawn', () => {
	test('The dash patterns are exported', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'O', kind: 'shapeOval', x: 100, y: 100, w: 160, h: 100, dash: 'dashed' },
				{ id: 'T', kind: 'shapeTriangle', x: 400, y: 100, w: 120, h: 104, dash: 'dotted' },
			],
			settings: NO_SHADOWS,
		} as never)
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [oval] = await svgQuery(page, svg, '[data-shape-id="O"] [data-part="body"]')
		const [triangle] = await svgQuery(page, svg, '[data-shape-id="T"] [data-part="body"]')
		expect(oval?.attrs['stroke-dasharray']).toBe('30 18')
		expect(triangle?.attrs['stroke-dasharray']).toBe('3 12')
		expect(triangle?.attrs['stroke-linecap']).toBe('round')
	})

	test('The thickness is exported in document units', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100, strokeWidth: 5 }],
			settings: NO_SHADOWS,
		} as never)
		await setCamera(page, { x: 200, y: 200, zoom: 2 })
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [body] = await svgQuery(page, svg, '[data-shape-id="R"] [data-part="body"]')
		expect(body?.attrs['stroke-width']).toBe('5')
		expect(body?.attrs['vector-effect']).toBeUndefined()
		const file = await exportAs(page, { format: 'png', scale: 2, background: true })
		const image = await decodePng(page, file.bytes)
		// The rectangle starts 32 units in, 64 pixels at x2: count the dark pixels of its left edge
		// on the row of its middle.
		const y = (32 + 50) * 2
		let dark = 0
		for (let x = 40; x < 90; x++) {
			const i = (y * image.w + x) * 4
			if (Math.max(image.data[i] ?? 255, image.data[i + 1] ?? 255, image.data[i + 2] ?? 255) < 128)
				dark++
		}
		expect(dark).toBeGreaterThanOrEqual(9)
		expect(dark).toBeLessThanOrEqual(11)
	})

	test('A free shape with no fill is exported transparent', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100, noFill: true }],
			settings: NO_SHADOWS,
		} as never)
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [body] = await svgQuery(page, svg, '[data-shape-id="R"] [data-part="body"]')
		expect(body?.attrs.fill).toBe('none')
		expect(body?.attrs.stroke).toBe('#000000')
		const file = await exportAs(page, { format: 'png', scale: 1, background: true })
		const image = await decodePng(page, file.bytes)
		const at = (x: number, y: number) => {
			const i = (y * image.w + x) * 4
			return [image.data[i], image.data[i + 1], image.data[i + 2]]
		}
		expect(at(32 + 80, 32 + 50)).toEqual([0xf2, 0xf2, 0xf2])
		expect(Math.max(...(at(32, 32 + 50) as number[]))).toBeLessThan(100)
	})

	test('The capped radius is exported', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 40, h: 20, radius: 32 }],
			settings: NO_SHADOWS,
		} as never)
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [body] = await svgQuery(page, svg, '[data-shape-id="R"] [data-part="body"]')
		expect(body?.attrs.rx).toBe('10')
		expect(body?.attrs.ry).toBe('10')
	})

	test('The fill and the stroke chosen in the bar are exported', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'D', kind: 'shapeDiamond', x: 300, y: 300, w: 140, h: 100 }],
			settings: NO_SHADOWS,
		})
		await click(page, { x: 370, y: 350 })
		await page.getByTestId('shape-stroke').click()
		await page.getByTestId('color-0470a5').click()
		await page.getByTestId('shape-fill').click()
		await page.getByTestId('color-ffe2df').click()
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [body] = await svgQuery(page, svg, '[data-shape-id="D"] [data-part="body"]')
		expect(body?.attrs.stroke).toBe('#0470a5')
		expect(body?.attrs.fill).toBe('#ffe2df')
	})
})

test.describe('The connectors are in the file', () => {
	const viewBox = (svg: string) =>
		(/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').trim().split(/\s+/).map(Number)

	test('A connector is in the SVG at its stack position', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C1', undefined, 100, 100, 200, 44),
				bar('C2', undefined, 600, 100, 200, 44),
				joint('k', { shape: 'C1', anchor: 'right' }, { shape: 'C2', anchor: 'left' }),
				postIt('P', 900, 300),
			],
			settings: NO_SHADOWS,
		})
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const groups = await svgQuery(page, svg, '[data-shape-id]')
		expect(groups.map((g) => g.attrs['data-shape-id'])).toEqual(['C1', 'C2', 'k', 'P'])
		const [line] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
		expect(line?.tag).toBe('path')
		expect(line?.attrs.stroke).toBe('#000000')
		expect(line?.attrs['stroke-width']).toBe('2')
		expect(line?.attrs.d).toBe('M 0 0 L 300 0')
		// The open arrow at its end (spec `export` changed by `connector-style`): the default head.
		const heads = await svgQuery(page, svg, '[data-shape-id="k"] [data-part^="head-"]')
		expect(heads.map((h) => [h.attrs['data-part'], h.attrs['data-head']])).toEqual([
			['head-end', 'arrow'],
		])
	})

	test('A connector casts no shadow in the file', async ({ page }) => {
		await seed(page, {
			shapes: [
				box160('A', 100, 100),
				box160('B', 400, 300),
				joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
		})
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		for (const id of ['A', 'B']) {
			const bodies = await svgQuery(
				page,
				svg,
				`[data-shape-id="${id}"] [data-part="surface"][filter]`,
			)
			expect(bodies, id).toHaveLength(1)
		}
		expect(await svgQuery(page, svg, '[data-shape-id="k"] [filter]')).toHaveLength(0)
		expect(await svgQuery(page, svg, '[data-shape-id="k"][filter]')).toHaveLength(0)
	})

	test('The view box holds the route of a connector', async ({ page }) => {
		await seed(page, {
			shapes: [
				box160('A', 100, 100),
				box160('B', 400, 300),
				joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'right' }),
			],
			settings: NO_SHADOWS,
		})
		const [vx, , vw] = viewBox(svgText(await exportAs(page, { format: 'svg' }))) as [
			number,
			number,
			number,
			number,
		]
		// The U turns at x = 580; the outer edge of its line, 2 wide, is at 581.
		expect(vx + vw).toBeGreaterThanOrEqual(581 + 32)
	})

	test('The PNG shows a connector', async ({ page }) => {
		await seed(page, {
			shapes: [joint('k', { x: 100, y: 100 }, { x: 300, y: 100 })],
			settings: NO_SHADOWS,
		})
		const file = await exportAs(page, { format: 'png', scale: 2, background: true })
		const image = await decodePng(page, file.bytes)
		const at = (x: number, y: number) => {
			const i = (y * image.w + x) * 4
			return [image.data[i], image.data[i + 1], image.data[i + 2]] as number[]
		}
		// The box of the export starts 32 units and the line's half width before the line; at x2.
		const line = Math.round(image.h / 2)
		const middle = Math.round(image.w / 2)
		expect(Math.max(...at(middle, line))).toBeLessThan(100)
		expect(at(middle, line - 20)).toEqual([0xf2, 0xf2, 0xf2])
	})

	test('A selected connector is exported without its handles', async ({ page }) => {
		await seed(page, {
			shapes: [joint('k', { x: 300, y: 300 }, { x: 500, y: 400 })],
			settings: NO_SHADOWS,
		})
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		expect(await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')).toHaveLength(1)
		expect(await svgQuery(page, svg, '[data-part="end-handle"]')).toHaveLength(0)
		expect(svg).not.toContain('end-handle')
	})
})

test.describe('Every style of a connector is exported as drawn', () => {
	const viewBox = (svg: string) =>
		(/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').trim().split(/\s+/).map(Number)

	/** The vertices of a head of the file, from its data-points, sorted. */
	const pointsOf = (attrs: Record<string, string>) =>
		(attrs['data-points'] ?? '')
			.trim()
			.split(/\s+/)
			.map((p) => p.split(',').map((v) => Math.round(Number(v) * 100) / 100) as [number, number])
			.sort((a, b) => a[0] - b[0] || a[1] - b[1])

	/** Opens a palette of the connector style bar and presses one of its entries. */
	const choose = async (page: import('@playwright/test').Page, trigger: string, entry: string) => {
		await page.getByTestId(trigger).click()
		await page.getByTestId(entry).click()
	}

	const joinedAB = (
		b: [number, number],
		heads: { startHead?: HeadWord; endHead?: HeadWord } = {},
	) => ({
		shapes: [
			box160('A', 100, 100),
			box160('B', b[0], b[1]),
			joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, 'elbow', heads),
		],
		settings: { ...NO_SHADOWS, nonOverlap: false, guides: false },
	})

	test('The line color and the dash of a connector are exported', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...joint('k', { x: 300, y: 300 }, { x: 500, y: 300 }),
					stroke: '#bf3a39',
					dash: 'dashed',
				},
			],
			settings: NO_SHADOWS,
		})
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [line] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
		expect(line?.attrs.stroke).toBe('#bf3a39')
		expect(line?.attrs['stroke-dasharray']).toBe('20 12')
		const [head] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="head-end"]')
		expect(head?.attrs['data-head']).toBe('arrow')
		expect(head?.attrs.stroke).toBe('#bf3a39')
		expect(head?.attrs['stroke-dasharray']).toBeUndefined()
	})

	test('The arrowheads of a connector are exported', async ({ page }) => {
		await seed(page, joinedAB([400, 100], { startHead: 'triangle', endHead: 'diamond' }))
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [start] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="head-start"]')
		const [end] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="head-end"]')
		expect(start?.tag).toBe('polygon')
		expect(start?.attrs.fill).toBe('#000000')
		expect(pointsOf(start?.attrs ?? {})).toEqual([
			[260, 150],
			[270, 145],
			[270, 155],
		])
		expect(end?.tag).toBe('polygon')
		expect(end?.attrs.fill).toBe('#000000')
		expect(pointsOf(end?.attrs ?? {})).toEqual([
			[388, 150],
			[394, 145],
			[394, 155],
			[400, 150],
		])
		// The polygon is drawn relative to the group of the connector, placed at the corner of its
		// box (260, 150).
		expect(start?.attrs.points).toBe('0,0 10,5 10,-5')
		const [group] = await svgQuery(page, svg, '[data-shape-id="k"]')
		expect((group?.attrs.transform ?? '').replace(/\s+/g, ' ')).toMatch(/translate\(260[ ,]150\)/)
	})

	test('Each head is exported at each end', async ({ page }) => {
		await seed(page, {
			shapes: [joint('k', { x: 300, y: 300 }, { x: 500, y: 300 })],
			settings: NO_SHADOWS,
		})
		await click(page, { x: 400, y: 300 })
		const expected: Record<string, { tag: string; fill: string } | null> = {
			none: null,
			arrow: { tag: 'path', fill: 'none' },
			triangle: { tag: 'polygon', fill: '#000000' },
			circle: { tag: 'circle', fill: '#000000' },
			diamond: { tag: 'polygon', fill: '#000000' },
		}
		for (const [kind, drawn] of Object.entries(expected)) {
			for (const end of ['start', 'end'] as const) {
				await choose(page, `connector-${end}-head`, `head-${kind}`)
				const svg = svgText(await exportAs(page, { format: 'svg' }))
				const heads = await svgQuery(page, svg, `[data-shape-id="k"] [data-part="head-${end}"]`)
				if (drawn === null) {
					expect(heads, `${kind} at the ${end}`).toHaveLength(0)
				} else {
					expect(heads, `${kind} at the ${end}`).toHaveLength(1)
					expect(heads[0]?.attrs['data-head']).toBe(kind)
					expect(heads[0]?.tag).toBe(drawn.tag)
					expect(heads[0]?.attrs.fill).toBe(drawn.fill)
				}
			}
		}
	})

	test('Each path is exported', async ({ page }) => {
		await seed(page, joinedAB([380, 260]))
		await click(page, { x: 320, y: 230 })
		expect(await selectedIds(page)).toEqual(['k'])
		const lineOf = async () => {
			const svg = svgText(await exportAs(page, { format: 'svg' }))
			const [line] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
			return line?.attrs.d ?? ''
		}
		// The group of the connector is placed at the corner of its box, (260, 150).
		expect(await lineOf()).toBe('M 0 0 L 60 0 L 60 160 L 120 160')
		await choose(page, 'connector-route', 'route-straight')
		expect(await lineOf()).toBe('M 0 0 L 120 160')
		await choose(page, 'connector-route', 'route-curve')
		expect(await lineOf()).toBe('M 0 0 C 100 0 20 160 120 160')
	})

	test('The PNG shows an arrowhead', async ({ page }) => {
		await seed(page, {
			shapes: [
				joint('k', { x: 100, y: 100 }, { x: 300, y: 100 }, 'elbow', { endHead: 'triangle' }),
			],
			settings: NO_SHADOWS,
		})
		const [vx, vy] = viewBox(svgText(await exportAs(page, { format: 'svg' }))) as [number, number]
		const file = await exportAs(page, { format: 'png', scale: 2, background: true })
		const image = await decodePng(page, file.bytes)
		const at = (x: number, y: number) => {
			const i = (Math.round((y - vy) * 2) * image.w + Math.round((x - vx) * 2)) * 4
			return [image.data[i], image.data[i + 1], image.data[i + 2]] as number[]
		}
		// Inside the triangle and off the line, then below the triangle.
		expect(Math.max(...at(292, 103))).toBeLessThan(100)
		expect(at(292, 110)).toEqual([0xf2, 0xf2, 0xf2])
	})

	test('The view box holds the curve and the heads', async ({ page }) => {
		await seed(page, {
			shapes: [
				box160('A', 100, 100),
				box160('B', 100, 300),
				joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'right' }, 'curve'),
			],
			settings: { ...NO_SHADOWS, nonOverlap: false },
		})
		const [vx, , vw] = viewBox(svgText(await exportAs(page, { format: 'svg' }))) as [
			number,
			number,
			number,
		]
		expect(vx + vw).toBeGreaterThanOrEqual(335 + 32)
	})
})

test.describe('The label of a connector is exported with its cut', () => {
	const viewBox = (svg: string) =>
		(/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').trim().split(/\s+/).map(Number)

	/** A connector `k` with its label, between A and B or between two free ends. */
	const withLabel = (text: string | null, free = false) => {
		const k = free
			? joint('k', { x: 100, y: 100 }, { x: 300, y: 100 }, 'straight')
			: joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' })
		return {
			shapes: [
				...(free ? [] : [box160('A', 100, 100), box160('B', 400, 100)]),
				text === null ? k : { ...k, text },
			],
			settings: { ...NO_SHADOWS, nonOverlap: false, guides: false },
		}
	}

	/** The field of the label of `k` as the board draws it, in document units. */
	const boardField = async (page: import('@playwright/test').Page) => {
		const label = page.locator('[data-shape-id="k"] [data-part="label"]')
		await expect(label).toHaveCount(1)
		const box = await label.boundingBox()
		const board = await page.getByTestId('board').boundingBox()
		const camera = await readCamera(page)
		if (!box || !board) throw new Error('no label drawn')
		return {
			x: (box.x - board.x) / camera.zoom + camera.x,
			y: (box.y - board.y) / camera.zoom + camera.y,
			w: box.width / camera.zoom,
			h: box.height / camera.zoom,
		}
	}

	/** The translation of the group of `k` in the file. */
	const origin = async (page: import('@playwright/test').Page, svg: string) => {
		const [group] = await svgQuery(page, svg, '[data-shape-id="k"]')
		const m = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(group?.attrs.transform ?? '')
		return { x: Number(m?.[1]), y: Number(m?.[2]) }
	}

	test('The label is in the SVG as text', async ({ page }) => {
		await seed(page, withLabel('::center:: Yes'))
		await boardField(page)
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [label] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="label"]')
		expect(label?.tag).toBe('foreignObject')
		expect(label?.text).toContain('Yes')
		const o = await origin(page, svg)
		const cx = o.x + Number(label?.attrs.x) + Number(label?.attrs.width) / 2
		const cy = o.y + Number(label?.attrs.y) + Number(label?.attrs.height) / 2
		expect(Math.abs(cx - 330)).toBeLessThanOrEqual(0.5)
		expect(Math.abs(cy - 150)).toBeLessThanOrEqual(0.5)
		// The export drops the test ids of the page: the text is the rich text of the label.
		const [text] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="label"] .rich-text')
		expect(text?.attrs['data-text-color']).toBe('#000000')
		expect(text?.attrs.style).toContain('font-size: 14px')
	})

	test('The cut is in the SVG', async ({ page }) => {
		await seed(page, withLabel('::center:: Yes'))
		const field = await boardField(page)
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [line] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
		const [head] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="head-end"]')
		const ref = line?.attrs.mask ?? ''
		expect(ref).toMatch(/^url\(#.+\)$/)
		expect(head?.attrs.mask).toBe(ref)
		const id = /^url\(#(.+)\)$/.exec(ref)?.[1] ?? ''
		const [hole] = await svgQuery(
			page,
			svg,
			`[data-shape-id="k"] mask[id="${id}"] rect[fill="#000"]`,
		)
		expect(hole).toBeDefined()
		const o = await origin(page, svg)
		const got = {
			x: o.x + Number(hole?.attrs.x),
			y: o.y + Number(hole?.attrs.y),
			w: Number(hole?.attrs.width),
			h: Number(hole?.attrs.height),
		}
		const want = { x: field.x - 4, y: field.y - 4, w: field.w + 8, h: field.h + 8 }
		for (const key of ['x', 'y', 'w', 'h'] as const)
			expect(Math.abs(got[key] - want[key]), key).toBeLessThanOrEqual(0.5)
		// No filled rectangle over the line, and every reference of the file is to the file itself.
		const rects = await svgQuery(page, svg, '[data-shape-id="k"] rect')
		const masked = await svgQuery(page, svg, '[data-shape-id="k"] mask rect')
		expect(rects.length).toBe(masked.length)
		for (const [, target] of svg.matchAll(/url\(#([^)]+)\)/g))
			expect(await svgQuery(page, svg, `[id="${target}"]`), target).toHaveLength(1)
	})

	test('The PNG shows the label and the cut', async ({ page }) => {
		await seed(page, withLabel('::center:: Yes', true))
		const field = await boardField(page)
		const [vx, vy] = viewBox(svgText(await exportAs(page, { format: 'svg' }))) as [number, number]
		const file = await exportAs(page, { format: 'png', scale: 2, background: true })
		const image = await decodePng(page, file.bytes)
		const at = (x: number, y: number) => {
			const i = (Math.round((y - vy) * 2) * image.w + Math.round((x - vx) * 2)) * 4
			return [image.data[i], image.data[i + 1], image.data[i + 2]] as number[]
		}
		expect(at(field.x - 2, 100)).toEqual([0xf2, 0xf2, 0xf2])
		expect(Math.max(...at(field.x - 20, 100))).toBeLessThan(100)
		let dark = 0
		for (let y = field.y; y <= field.y + field.h; y += 0.5)
			for (let x = field.x; x <= field.x + field.w; x += 0.5)
				if (Math.max(...at(x, y)) < 100) dark++
		expect(dark).toBeGreaterThan(0)
	})

	test('The view box holds the label', async ({ page }) => {
		await seed(page, withLabel('::center:: One\n::center:: Two\n::center:: Three', true))
		const field = await boardField(page)
		expect(field.h).toBeGreaterThan(3 * 18.2 - 1)
		const [, vy, , vh] = viewBox(svgText(await exportAs(page, { format: 'svg' }))) as [
			number,
			number,
			number,
			number,
		]
		expect(Math.abs(vy - (field.y - 32))).toBeLessThanOrEqual(0.5)
		expect(Math.abs(vy + vh - (field.y + field.h + 32))).toBeLessThanOrEqual(0.5)
	})

	test('A connector with no label is exported whole', async ({ page }) => {
		await seed(page, withLabel(null))
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [line] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
		expect(line).toBeDefined()
		expect(line?.attrs.mask).toBeUndefined()
		expect(await svgQuery(page, svg, '[data-shape-id="k"] mask')).toHaveLength(0)
	})
})

// ------------------------------------------------------------- the marks of a text (text-marks)

test.describe('The marks of a text are exported as drawn', () => {
	interface Look {
		color: string
		underline: boolean
		struck: boolean
	}

	/**
	 * The look of each word of the text of `id` in an exported SVG, read the way a browser draws
	 * the file: the file is mounted in a shadow root, out of reach of the page's own stylesheets,
	 * so that only the file itself draws it.
	 */
	async function fileLooks(page: Page, svg: string, id: string): Promise<Record<string, Look>> {
		return page.evaluate(
			([source, shapeId]) => {
				const host = document.createElement('div')
				host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden'
				document.body.append(host)
				const root = host.attachShadow({ mode: 'open' })
				root.innerHTML = source as string
				try {
					const rich = root.querySelector(`[data-shape-id="${shapeId}"] .rich-text`)
					if (!rich) throw new Error(`no text in the file for ${shapeId}`)
					const out: Record<string, Look> = {}
					const walker = document.createTreeWalker(rich, NodeFilter.SHOW_TEXT)
					for (let node = walker.nextNode(); node; node = walker.nextNode()) {
						const el = node.parentElement
						if (!el) continue
						let underline = false
						let struck = false
						for (let e: Element | null = el; e && e !== rich.parentElement; e = e.parentElement) {
							const line = getComputedStyle(e).textDecorationLine
							if (line.includes('underline')) underline = true
							if (line.includes('line-through')) struck = true
						}
						for (const word of (node.textContent ?? '').split(/\s+/).filter((w) => w !== ''))
							out[word] = { color: getComputedStyle(el).color, underline, struck }
					}
					return out
				} finally {
					host.remove()
				}
			},
			[svg, id] as const,
		)
	}

	/** The box of the letters of `word` in the drawn text of `id`, in document units (zoom 1). */
	async function wordBox(
		page: Page,
		id: string,
		word: string,
	): Promise<{ x: number; y: number; w: number; h: number }> {
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		const origin = await toScreen(page, { x: 0, y: 0 })
		const r = await page.evaluate(
			([shapeId, w]) => {
				const el = document.querySelector(`[data-testid="text-${shapeId}"]`)
				if (!el) return null
				const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
				for (let node = walker.nextNode(); node; node = walker.nextNode()) {
					const at = (node.textContent ?? '').indexOf(w as string)
					if (at < 0) continue
					const range = document.createRange()
					range.setStart(node, at)
					range.setEnd(node, at + (w as string).length)
					const b = range.getBoundingClientRect()
					return { x: b.left, y: b.top, w: b.width, h: b.height }
				}
				return null
			},
			[id, word] as const,
		)
		if (!r) throw new Error(`no ${word} drawn in ${id}`)
		return { x: r.x - origin.x, y: r.y - origin.y, w: r.w, h: r.h }
	}

	/** The PNG at x2 with the Background on, decoded, and the view box of the same export. */
	async function png(page: Page) {
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [vx, vy] = (/viewBox="(-?[\d.]+) (-?[\d.]+) /.exec(svg) ?? []).slice(1).map(Number)
		const file = await exportAs(page, { format: 'png', scale: 2, background: true })
		const image = await decodePng(page, file.bytes)
		/** The RGB of the pixel at a document point. */
		const at = (x: number, y: number): [number, number, number] => {
			const i = (Math.round((y - (vy ?? 0)) * 2) * image.w + Math.round((x - (vx ?? 0)) * 2)) * 4
			return [image.data[i] ?? 0, image.data[i + 1] ?? 0, image.data[i + 2] ?? 0]
		}
		return { image, at }
	}

	test('The SVG draws the line through', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200, '~~Alpha~~ beta')],
			settings: NO_SHADOWS,
		})
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const looks = await fileLooks(page, svg, 'P')
		expect(looks.Alpha?.struck).toBe(true)
		expect(looks.beta?.struck).toBe(false)
		const [struck] = await svgQuery(page, svg, '[data-shape-id="P"] s')
		expect(struck?.text).toBe('Alpha')
		expect(scanSvg(svg)).toEqual([])
	})

	test('The SVG draws a link as underlined blue text without its address', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200, '[unFIX](https://unfix.com)')],
			settings: NO_SHADOWS,
		})
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [link] = await svgQuery(page, svg, '[data-shape-id="P"] a')
		expect(link?.text).toBe('unFIX')
		expect((await fileLooks(page, svg, 'P')).unFIX).toEqual({
			color: 'rgb(4, 112, 165)',
			underline: true,
			struck: false,
		})
		expect(scanSvg(svg)).toEqual([])
		expect(svg).not.toContain('unfix.com')
		expect(svg).not.toContain('https:')
	})

	test('The PNG draws the line through', async ({ page }) => {
		/** The dark pixels of each row, in the columns of the gap between "Alpha" and "Beta". */
		const gapRows = async (text: string): Promise<number[]> => {
			await seed(page, { shapes: [freeText('T', 100, 100, { text })], settings: NO_SHADOWS })
			const alpha = await wordBox(page, 'T', 'Alpha')
			const beta = await wordBox(page, 'T', 'Beta')
			const { at } = await png(page)
			const from = alpha.x + alpha.w + 2
			const to = beta.x - 2
			expect(to - from).toBeGreaterThan(10)
			const rows: number[] = []
			for (let y = alpha.y; y <= alpha.y + alpha.h; y += 0.5) {
				let dark = 0
				let all = 0
				for (let x = from; x <= to; x += 0.5) {
					all++
					if (Math.max(...at(x, y)) < 100) dark++
				}
				rows.push(dark / all)
			}
			return rows
		}
		const struck = await gapRows('~~Alpha     Beta~~')
		expect(Math.max(...struck)).toBeGreaterThan(0.9)
		const plain = await gapRows('Alpha     Beta')
		expect(Math.max(...plain)).toBe(0)
	})

	test('The PNG draws a link underlined and blue', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('T', 100, 100, { text: '[unFIX](https://unfix.com)' })],
			settings: NO_SHADOWS,
		})
		const word = await wordBox(page, 'T', 'unFIX')
		const { at } = await png(page)
		const blue = (p: [number, number, number]) =>
			Math.abs(p[0] - 4) <= 8 && Math.abs(p[1] - 112) <= 8 && Math.abs(p[2] - 165) <= 8
		let found = 0
		let widest = 0
		for (let y = word.y; y <= word.y + word.h + 2; y += 0.5) {
			let row = 0
			for (let x = word.x; x <= word.x + word.w; x += 0.5) {
				if (blue(at(x, y))) {
					found++
					row++
				}
			}
			widest = Math.max(widest, row / (word.w * 2 + 1))
		}
		expect(found).toBeGreaterThan(20)
		// The underline: a row of blue under the letters, as wide as the word.
		expect(widest).toBeGreaterThan(0.9)
	})
})

test.describe('The Background of a file is the background color of its page', () => {
	const crew = () => bar('C', undefined, 100, 100, 300, 44)

	test('An SVG is filled with the color of its page', async ({ page }) => {
		await seed(page, pagedWithBackgrounds([crew()], [], ['#d6edfe'], { settings: NO_SHADOWS }))
		const text = svgText(await exportAs(page, { format: 'svg', background: true, grid: false }))
		const [first] = await svgQuery(page, text, 'svg > rect, svg > g')
		expect(first?.tag).toBe('rect')
		expect(first?.attrs.fill).toBe('#d6edfe')
		expect(first?.attrs['data-part']).toBe('export-background')
	})

	test('A PNG is filled with the color of its page', async ({ page }) => {
		await seed(page, pagedWithBackgrounds([crew()], [], ['#d6edfe'], { settings: NO_SHADOWS }))
		const file = await exportAs(page, { format: 'png', scale: 1, background: true, grid: false })
		const [corner] = await pixelsOf(page, file.bytes, [{ x: 0, y: 0 }])
		expect(corner).toEqual({ r: 0xd6, g: 0xed, b: 0xfe, a: 255 })
	})

	test('A transparent export ignores the color of the page', async ({ page }) => {
		await seed(page, pagedWithBackgrounds([crew()], [], ['#d6edfe'], { settings: NO_SHADOWS }))
		const text = svgText(await exportAs(page, { format: 'svg', background: false, grid: false }))
		expect(text).not.toContain('export-background')
		expect(text).not.toContain('#d6edfe')
		const file = await exportAs(page, { format: 'png', scale: 1, background: false, grid: false })
		const [corner] = await pixelsOf(page, file.bytes, [{ x: 0, y: 0 }])
		expect(corner?.a).toBe(0)
	})

	test('The grid of a file follows the color of its page', async ({ page }) => {
		await seed(page, pagedWithBackgrounds([crew()], [], ['#000000'], { settings: NO_SHADOWS }))
		const text = svgText(await exportAs(page, { format: 'svg', background: true, grid: true }))
		const [background] = await svgQuery(page, text, '[data-part="export-background"]')
		expect(background?.attrs.fill).toBe('#000000')
		const [dot] = await svgQuery(page, text, 'pattern circle')
		expect(dot?.attrs.fill).toBe('#2f2f2f')
	})
})

test.describe('An imposed text size is exported as drawn', () => {
	/**
	 * What the file says of the label of a shape, read the way a browser draws it: the file is
	 * mounted off screen; the font size of its text, whether the text or an ancestor in the shape
	 * cuts it, its number of lines, and how far its letters reach below the body of the shape.
	 */
	async function fileLabel(page: Page, source: string, id: string) {
		return page.evaluate(
			([text, shapeId]) => {
				const host = document.createElement('div')
				host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden'
				host.innerHTML = text as string
				document.body.append(host)
				try {
					const group = host.querySelector(`[data-shape-id="${shapeId}"]`)
					const rich = group?.querySelector('.rich-text') as HTMLElement | null
					const body = group?.querySelector('[data-part="body"]')
					if (!group || !rich || !body) throw new Error(`no label in the file for ${shapeId}`)
					let clipped = false
					for (let n: Element | null = rich; n && n !== group; n = n.parentElement) {
						const style = getComputedStyle(n)
						if (style.overflow.includes('hidden') || n.getAttribute('clip-path')) clipped = true
					}
					const range = document.createRange()
					range.selectNodeContents(rich)
					const rects = [...range.getClientRects()]
					const lines = new Set(rects.map((r) => Math.round(r.top))).size
					const bottom = Math.max(...rects.map((r) => r.bottom))
					return {
						fontSize: Number.parseFloat(getComputedStyle(rich).fontSize),
						clipped,
						lines,
						below: bottom - body.getBoundingClientRect().bottom,
					}
				} finally {
					host.remove()
				}
			},
			[source, id] as const,
		)
	}

	/** The rows of a PNG that hold a dark pixel (the black letters on a light Post-it). */
	function darkRows(image: { w: number; h: number; data: number[] }): number {
		let rows = 0
		for (let y = 0; y < image.h; y++) {
			for (let x = 0; x < image.w; x++) {
				const i = (y * image.w + x) * 4
				if (
					(image.data[i] ?? 255) < 80 &&
					(image.data[i + 1] ?? 255) < 80 &&
					(image.data[i + 2] ?? 255) < 80
				) {
					rows++
					break
				}
			}
		}
		return rows
	}

	test('A Crew label at 30 overflows its box in the SVG export', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 700, 400),
				{
					id: 'C',
					kind: 'crewBar',
					parent: 'A',
					x: 150,
					y: 200,
					w: 452,
					h: 44,
					text: 'Payments and invoicing for every customer of the region',
					fontSize: 30,
				},
			],
			settings: NO_SHADOWS,
		})
		const label = await fileLabel(page, svgText(await exportAs(page, { format: 'svg' })), 'C')
		expect(label.fontSize).toBe(30)
		expect(label.clipped).toBe(false)
		expect(label.lines).toBeGreaterThan(1)
		expect(label.below).toBeGreaterThan(10)
	})

	test('A Post-it at an imposed size is exported at that size', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 100, 100, 200, 200, 'Plan'), fontSize: 24 }],
			settings: NO_SHADOWS,
		})
		const image = await decodePng(page, (await exportAs(page, { format: 'png', scale: 1 })).bytes)
		// The letters of "Plan" at 24: about one line of 24, far less than the fit of the Post-it.
		const rows = darkRows(image)
		expect(rows).toBeGreaterThan(10)
		expect(rows).toBeLessThan(32)
	})

	test('A document with no size exports as before', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200, 'Plan')],
			settings: NO_SHADOWS,
		})
		const image = await decodePng(page, (await exportAs(page, { format: 'png', scale: 1 })).bytes)
		// The fit of a Post-it draws "Plan" much larger than 24.
		expect(darkRows(image)).toBeGreaterThan(40)
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		expect(svg).not.toContain('font-size:24px')
	})
})

test.describe('The effective text size of an element follows one rule', () => {
	test('The board, the editor and the export draw the same size', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100, 200, 200, 'Plan'), fontSize: 24 }] })
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const size = await page.evaluate((source) => {
			const host = document.createElement('div')
			host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden'
			host.innerHTML = source
			document.body.append(host)
			try {
				const rich = host.querySelector('[data-shape-id="P"] .rich-text')
				return rich ? Number.parseFloat(getComputedStyle(rich).fontSize) : 0
			} finally {
				host.remove()
			}
		}, svg)
		expect(size).toBe(24)
	})
})

test.describe('An edited curve is exported as drawn', () => {
	const viewBox = (svg: string) =>
		(/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').trim().split(/\s+/).map(Number)
	/** The `d` of a line placed at `origin`, written in the coordinates of the document. */
	const inDocument = (d: string, origin: { x: number; y: number }) => {
		let i = 0
		return d.replace(/-?[\d.]+/g, (n) => {
			const v = Number(n) + (i++ % 2 === 0 ? origin.x : origin.y)
			return String(Math.round(v * 100) / 100)
		})
	}
	const editedAB = () => ({
		shapes: [box160('A', 100, 100), box160('B', 380, 260), curveAB('k', SPEC_PATH)],
		settings: { ...NO_SHADOWS, nonOverlap: false },
	})
	const SEGMENTS = 'M 260 150 C 310 150 315 190 320 230 C 325 270 330 310 380 310'

	test('The SVG draws the segments of an edited curve', async ({ page }) => {
		await seed(page, editedAB())
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [line] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
		const k = (await readShapes(page)).find((s) => s.id === 'k')
		if (!k) throw new Error('no connector k')
		expect(inDocument(line?.attrs.d ?? '', k)).toBe(SEGMENTS)
	})

	test('A selected edited curve is exported without its handles', async ({ page }) => {
		await seed(page, editedAB())
		// The point of the parameter one quarter of its first segment, away from the knot and the handles.
		await click(page, { x: 289.77, y: 156.88 })
		expect(await selectedIds(page)).toEqual(['k'])
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const lines = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
		expect(lines).toHaveLength(1)
		const k = (await readShapes(page)).find((s) => s.id === 'k')
		if (!k) throw new Error('no connector k')
		expect(inDocument(lines[0]?.attrs.d ?? '', k)).toBe(SEGMENTS)
		for (const part of ['path-knot', 'path-control', 'path-arm', 'end-handle']) {
			expect(await svgQuery(page, svg, `[data-part="${part}"]`), part).toHaveLength(0)
		}
		expect(svg).not.toContain('path-hint')
	})

	test('The view box holds an edited curve', async ({ page }) => {
		const c = joint('k', { x: 300, y: 300 }, { x: 500, y: 300 }, 'curve')
		c.connector.path = {
			start: [50, 0],
			end: [-50, 0],
			knots: [{ x: 400, y: 200, in: [-25, 0], out: [25, 0] }],
		}
		await seed(page, { shapes: [c], settings: NO_SHADOWS })
		const [, vy, , vh] = viewBox(svgText(await exportAs(page, { format: 'svg' }))) as [
			number,
			number,
			number,
			number,
		]
		expect(vy).toBeLessThanOrEqual(200 - 1)
		expect(vy + vh).toBeGreaterThanOrEqual(300 + 1)
	})
})

test.describe('An edited right-angle route is exported as drawn', () => {
	const viewBox = (svg: string) =>
		(/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').trim().split(/\s+/).map(Number)
	/** The `d` of a line placed at `origin`, written in the coordinates of the document. */
	const inDocument = (d: string, origin: { x: number; y: number }) => {
		let i = 0
		return d.replace(/-?[\d.]+/g, (n) => {
			const v = Number(n) + (i++ % 2 === 0 ? origin.x : origin.y)
			return String(Math.round(v * 100) / 100)
		})
	}
	const editedAB = () => ({
		shapes: [
			box160('A', 100, 100),
			box160('B', 400, 300),
			elbowAB('k', [
				[370, 150],
				[370, 350],
			]),
		],
		settings: { ...NO_SHADOWS, nonOverlap: false },
	})

	test('The SVG draws the points of an edited right-angle route', async ({ page }) => {
		await seed(page, editedAB())
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const [line] = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
		const k = (await readShapes(page)).find((s) => s.id === 'k')
		if (!k) throw new Error('no connector k')
		expect(inDocument(line?.attrs.d ?? '', k)).toBe('M 260 150 L 370 150 L 370 350 L 400 350')
	})

	test('The view box holds an edited right-angle route', async ({ page }) => {
		const c = joint('k', { x: 300, y: 300 }, { x: 500, y: 300 })
		c.connector.waypoints = [
			[300, 200],
			[500, 200],
		]
		await seed(page, { shapes: [c], settings: NO_SHADOWS })
		const [, vy, , vh] = viewBox(svgText(await exportAs(page, { format: 'svg' }))) as [
			number,
			number,
			number,
			number,
		]
		expect(vy).toBeLessThanOrEqual(200 - 1)
		expect(vy + vh).toBeGreaterThanOrEqual(300 + 1)
	})

	test('A selected edited right-angle route is exported without its handles', async ({ page }) => {
		await seed(page, editedAB())
		// A point of the first segment, away from its middle and its ends.
		await click(page, { x: 280, y: 150 })
		expect(await selectedIds(page)).toEqual(['k'])
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		const lines = await svgQuery(page, svg, '[data-shape-id="k"] [data-part="line"]')
		expect(lines).toHaveLength(1)
		for (const part of ['path-knot', 'path-segment', 'path-control', 'end-handle']) {
			expect(await svgQuery(page, svg, `[data-part="${part}"]`), part).toHaveLength(0)
		}
		expect(svg).not.toContain('path-hint')
	})
})
