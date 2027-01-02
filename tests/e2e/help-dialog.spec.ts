import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	base,
	click,
	editingId,
	editorText,
	isMac,
	openEditor,
	openEditorFor,
	postIt,
	pressEscape,
	pressedTools,
	readDocument,
	readHistory,
	readShapes,
	seed,
	selectedIds,
	toScreen,
	undo,
} from './helpers'

/**
 * The Help dialog (change `help-dialog`). The browser checks what the unit tests cannot: the three
 * ways in, the modal behaviour, the two tabs, the tables as rendered, the links and the version.
 */

// Change `top-bar-tidy`: the Help button is the last button of the File group.
const helpButton = (page: Page) => page.getByTestId('file-group').getByTestId('help-button')
const dialog = (page: Page) => page.getByTestId('help-dialog')
const closeButton = (page: Page) => page.getByTestId('help-close')
const shortcutsTab = (page: Page) => page.getByTestId('help-tab-shortcuts')
const licensesTab = (page: Page) => page.getByTestId('help-tab-licenses')
const shortcutsPanel = (page: Page) => page.getByTestId('help-panel-shortcuts')
const licensesPanel = (page: Page) => page.getByTestId('help-panel-licenses')

/** Opens the dialog with its Help button. */
async function openHelp(page: Page): Promise<void> {
	await helpButton(page).click()
	await expect(dialog(page)).toBeVisible()
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The Help dialog opens from the top bar and from the question mark key', () => {
	test('The Help button opens the dialog', async ({ page }) => {
		await openHelp(page)
		await expect(dialog(page)).toHaveAccessibleName('Help')
		await expect(shortcutsTab(page)).toBeVisible()
		await expect(licensesTab(page)).toBeVisible()
	})

	test('The question mark key opens the dialog', async ({ page }) => {
		await page.keyboard.press('?')
		await expect(dialog(page)).toBeVisible()
		await expect(shortcutsTab(page)).toHaveAttribute('aria-selected', 'true')
	})

	test('A question mark typed in a text stays in the text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Alpha')] })
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('?')
		expect(await editorText(page)).toBe('Alpha?')
		await expect(dialog(page)).toBeHidden()
		await pressEscape(page)
		expect((await readShapes(page))[0]?.text).toContain('?')
	})

	test('A question mark does not open a second dialog', async ({ page }) => {
		await openHelp(page)
		await licensesTab(page).click()
		await expect(licensesPanel(page)).toBeVisible()
		await page.keyboard.press('?')
		await expect(page.getByRole('dialog')).toHaveCount(1)
		await expect(licensesTab(page)).toHaveAttribute('aria-selected', 'true')
	})

	test('Opening the dialog leaves the session as it is', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), postIt('P', 500, 100, 120, 120)] })
		await click(page, { x: 560, y: 160 })
		expect(await selectedIds(page)).toEqual(['P'])
		await armTool(page, 'crewBar')
		expect(await pressedTools(page)).toEqual(['crewBar'])
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openHelp(page)
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await pressedTools(page)).toEqual(['crewBar'])
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})
})

test.describe('The Help dialog is modal and leaves the board and its history untouched', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), postIt('P', 500, 100, 120, 120, 'Alpha')] })
	})

	test('Escape closes the dialog', async ({ page }) => {
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openHelp(page)
		await pressEscape(page)
		await expect(dialog(page)).toBeHidden()
		await expect(helpButton(page)).toBeFocused()
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})

	test('The close button closes the dialog', async ({ page }) => {
		await openHelp(page)
		await closeButton(page).click()
		await expect(dialog(page)).toBeHidden()
		await expect(helpButton(page)).toBeFocused()
	})

	test('The focus stays inside the dialog', async ({ page }) => {
		await openHelp(page)
		const focusables = await dialog(page).evaluate((element) =>
			[...element.querySelectorAll<HTMLElement>('button, a[href], [role="tabpanel"]')]
				.filter((node) => node.getClientRects().length > 0)
				.map((node) => node.getAttribute('data-testid') ?? ''),
		)
		expect(focusables.length).toBeGreaterThan(1)
		const first = focusables[0] ?? ''
		const last = focusables[focusables.length - 1] ?? ''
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

	test('The keyboard of the board does nothing while the dialog is open', async ({ page }) => {
		await click(page, { x: 560, y: 160 })
		expect(await selectedIds(page)).toEqual(['P'])
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openHelp(page)
		await page.keyboard.press('Delete')
		await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+a`)
		await expect(dialog(page)).toBeVisible()
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})

	test('A press on the board does not reach it while the dialog is open', async ({ page }) => {
		await click(page, { x: 560, y: 160 })
		expect(await selectedIds(page)).toEqual(['P'])
		await openHelp(page)
		await click(page, { x: 900, y: 500 })
		await expect(dialog(page)).toBeVisible()
		expect(await selectedIds(page)).toEqual(['P'])
		expect((await readShapes(page)).map((shape) => shape.id)).toEqual(['A', 'P'])
	})

	test('The dialog adds no undo step', async ({ page }) => {
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openHelp(page)
		await licensesTab(page).click()
		await shortcutsTab(page).click()
		await pressEscape(page)
		await undo(page)
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})
})

test.describe('The Help dialog holds two tabs', () => {
	test('The dialog opens on the Shortcuts tab', async ({ page }) => {
		await openHelp(page)
		await expect(shortcutsTab(page)).toHaveText('Shortcuts')
		await expect(shortcutsTab(page)).toHaveAttribute('aria-selected', 'true')
		await expect(page.getByTestId('help-group-selection')).toBeVisible()
		await pressEscape(page)
		await expect(licensesTab(page)).toHaveAttribute('aria-selected', 'false')
		await openHelp(page)
		await expect(shortcutsTab(page)).toHaveAttribute('aria-selected', 'true')
		await expect(page.getByTestId('help-group-selection')).toBeVisible()
	})

	test('A press switches the tab', async ({ page }) => {
		await openHelp(page)
		await licensesTab(page).click()
		await expect(licensesPanel(page)).toBeVisible()
		await expect(page.getByTestId('help-group-selection')).toHaveCount(0)
		await expect(page.getByTestId('help-credit-application')).toBeVisible()
		await shortcutsTab(page).click()
		await expect(page.getByTestId('help-group-selection')).toBeVisible()
		await expect(page.getByTestId('help-credit-application')).toHaveCount(0)
	})

	test('The tabs work with the keyboard', async ({ page }) => {
		await openHelp(page)
		await shortcutsTab(page).focus()
		await page.keyboard.press('ArrowRight')
		await expect(licensesTab(page)).toHaveAttribute('aria-selected', 'true')
		await expect(licensesPanel(page)).toBeVisible()
		await page.keyboard.press('ArrowLeft')
		await expect(shortcutsTab(page)).toHaveAttribute('aria-selected', 'true')
		await expect(shortcutsPanel(page)).toBeVisible()
	})

	test('The dialog scrolls in a short window', async ({ page }) => {
		await page.setViewportSize({ width: 900, height: 400 })
		await openHelp(page)
		await page
			.getByTestId('help-panel-shortcuts')
			.evaluate((panel) => panel.scrollTo({ top: panel.scrollHeight }))
		const last = page.getByTestId('help-shortcut-export')
		await expect(last).toBeVisible()
		await expect(shortcutsTab(page)).toBeVisible()
		await expect(closeButton(page)).toBeVisible()
	})
})

test.describe('The Shortcuts tab lists the commands in groups', () => {
	test('The seven groups follow one another in order', async ({ page }) => {
		await openHelp(page)
		const groups = await shortcutsPanel(page)
			.locator('section')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: node.getAttribute('data-testid') ?? '',
					title: node.querySelector('h3')?.textContent ?? '',
					rows: node.querySelectorAll('[data-testid^="help-shortcut-"]').length,
				})),
			)
		expect(groups.map((group) => group.id)).toEqual([
			'help-group-selection',
			'help-group-camera',
			'help-group-pages',
			'help-group-presentation',
			'help-group-history',
			'help-group-clipboard',
			'help-group-move',
			'help-group-arrange',
			'help-group-text',
			'help-group-files',
		])
		expect(groups.map((group) => group.title)).toEqual([
			'Selection',
			'Camera',
			'Pages',
			'Presentation',
			'History',
			'Clipboard',
			'Move',
			'Arrange',
			'Text',
			'Files',
		])
		expect(groups.map((group) => group.rows)).toEqual([11, 13, 2, 8, 2, 4, 2, 5, 12, 5])
	})

	test('The Files group has a row for export', async ({ page }) => {
		await openHelp(page)
		const ids = await page
			.getByTestId('help-group-files')
			.locator('[data-testid^="help-shortcut-"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => (node.getAttribute('data-testid') ?? '').replace('help-shortcut-', '')),
			)
		expect(ids).toEqual(['new', 'open', 'save', 'save-as', 'export'])
		const accelerator = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		await expect(page.getByTestId('help-shortcut-export').locator('dd')).toHaveText(
			`Shift+${accelerator}+X`,
		)
		await expect(page.getByTestId('help-shortcut-export').locator('dt')).toHaveText('Export')
	})

	test('The Camera group lists the navigation gestures', async ({ page }) => {
		await openHelp(page)
		const accelerator = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		const rows = await page
			.getByTestId('help-group-camera')
			.locator('[data-testid^="help-shortcut-"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: (node.getAttribute('data-testid') ?? '').replace('help-shortcut-', ''),
					label: node.querySelector('dt')?.textContent?.trim() ?? '',
					keys: node.querySelector('dd')?.textContent?.trim() ?? '',
				})),
			)
		expect(rows).toEqual([
			{ id: 'pan', label: 'Pan (trackpad)', keys: 'Wheel' },
			{ id: 'zoom', label: 'Zoom (trackpad)', keys: 'Control+Wheel' },
			{ id: 'zoom-mouse', label: 'Zoom (mouse)', keys: 'Wheel' },
			{
				id: 'navigation',
				label: 'Choose trackpad or mouse navigation (buttons at the bottom right)',
				keys: 'Click',
			},
			{ id: 'hand-pan', label: 'Pan with the hand', keys: 'Space+Drag' },
			{ id: 'middle-pan', label: 'Pan with the middle button', keys: 'Middle drag' },
			{ id: 'zoom-in', label: 'Zoom in', keys: `${accelerator}+=` },
			{ id: 'zoom-out', label: 'Zoom out', keys: `${accelerator}+-` },
			{ id: 'zoom-reset', label: 'Zoom to 100 %', keys: `${accelerator}+0` },
			{ id: 'fit-content', label: 'Fit to content', keys: 'Shift+1' },
			{ id: 'fit-selection', label: 'Fit to the selection', keys: 'Shift+2' },
			{ id: 'hand-tool', label: 'Hand tool', keys: 'H' },
			{ id: 'select-tool', label: 'Back to the selection tool', keys: 'V' },
		])
	})

	test('The Camera group lists the zoom and fit shortcuts', async ({ page }) => {
		await openHelp(page)
		const accelerator = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		const rows = await page
			.getByTestId('help-group-camera')
			.locator('[data-testid^="help-shortcut-"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: (node.getAttribute('data-testid') ?? '').replace('help-shortcut-', ''),
					keys: node.querySelector('dd')?.textContent?.trim() ?? '',
				})),
			)
		const from = rows.findIndex((row) => row.id === 'middle-pan')
		expect(rows.slice(from + 1, from + 7)).toEqual([
			{ id: 'zoom-in', keys: `${accelerator}+=` },
			{ id: 'zoom-out', keys: `${accelerator}+-` },
			{ id: 'zoom-reset', keys: `${accelerator}+0` },
			{ id: 'fit-content', keys: 'Shift+1' },
			{ id: 'fit-selection', keys: 'Shift+2' },
			{ id: 'hand-tool', keys: 'H' },
		])
	})

	test('The Pages group lists the page shortcuts', async ({ page }) => {
		await openHelp(page)
		const ids = await shortcutsPanel(page)
			.locator('section')
			.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid') ?? ''))
		expect(ids.indexOf('help-group-pages')).toBe(ids.indexOf('help-group-camera') + 1)
		const rows = await page
			.getByTestId('help-group-pages')
			.locator('[data-testid^="help-shortcut-"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: (node.getAttribute('data-testid') ?? '').replace('help-shortcut-', ''),
					label: node.querySelector('dt')?.textContent?.trim() ?? '',
					keys: node.querySelector('dd')?.textContent?.trim() ?? '',
				})),
			)
		expect(rows).toEqual([
			{ id: 'previous-page', label: 'Previous page', keys: 'Page Up' },
			{ id: 'next-page', label: 'Next page', keys: 'Page Down' },
		])
	})

	test('The Presentation group lists the presentation keys', async ({ page }) => {
		await openHelp(page)
		const ids = await shortcutsPanel(page)
			.locator('section')
			.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid') ?? ''))
		expect(ids.indexOf('help-group-presentation')).toBe(ids.indexOf('help-group-pages') + 1)
		const rows = await page
			.getByTestId('help-group-presentation')
			.locator('[data-testid^="help-shortcut-"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: (node.getAttribute('data-testid') ?? '').replace('help-shortcut-', ''),
					label: node.querySelector('dt')?.textContent?.trim() ?? '',
					keys: node.querySelector('dd')?.textContent?.trim() ?? '',
				})),
			)
		const accelerator = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		expect(rows).toEqual([
			{ id: 'present', label: 'Start the presentation', keys: `${accelerator}+Enter` },
			{ id: 'next-slide', label: 'Next slide', keys: 'Right, Down, Page Down, Space, Click' },
			{ id: 'previous-slide', label: 'Previous slide', keys: 'Left, Up, Page Up, Backspace' },
			{ id: 'first-slide', label: 'First slide', keys: 'Home' },
			{ id: 'last-slide', label: 'Last slide', keys: 'End' },
			{ id: 'highlighter', label: 'Highlighter', keys: 'H' },
			{ id: 'erase-highlights', label: 'Erase the highlights', keys: 'E' },
			{ id: 'end-presentation', label: 'End the presentation', keys: 'Escape' },
		])
	})

	test('The Selection group lists the lock shortcut', async ({ page }) => {
		await openHelp(page)
		const ids = await page
			.getByTestId('help-group-selection')
			.locator('[data-testid^="help-shortcut-"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => (node.getAttribute('data-testid') ?? '').replace('help-shortcut-', '')),
			)
		expect(ids.slice(ids.indexOf('ungroup'), ids.indexOf('ungroup') + 3)).toEqual([
			'ungroup',
			'lock',
			'delete',
		])
		const row = page.getByTestId('help-shortcut-lock')
		await expect(row.locator('dt')).toHaveText('Lock or unlock')
		const accelerator = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		await expect(row.locator('dd')).toHaveText(`Shift+${accelerator}+L`)
	})

	test('The Arrange group lists the stacking shortcuts', async ({ page }) => {
		await openHelp(page)
		const ids = await shortcutsPanel(page)
			.locator('section')
			.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid') ?? ''))
		expect(ids.indexOf('help-group-arrange')).toBe(ids.indexOf('help-group-move') + 1)
		const rows = await page
			.getByTestId('help-group-arrange')
			.locator('[data-testid^="help-shortcut-"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: (node.getAttribute('data-testid') ?? '').replace('help-shortcut-', ''),
					label: node.querySelector('dt')?.textContent?.trim() ?? '',
					keys: node.querySelector('dd')?.textContent?.trim() ?? '',
				})),
			)
		expect(rows).toEqual([
			{ id: 'bring-to-front', label: 'Bring to front', keys: ']' },
			{ id: 'bring-forward', label: 'Bring forward', keys: 'Alt+]' },
			{ id: 'send-backward', label: 'Send backward', keys: 'Alt+[' },
			{ id: 'send-to-back', label: 'Send to back', keys: '[' },
			{ id: 'context-menu', label: 'Open the context menu', keys: 'Right click, Shift+F10, Menu' },
		])
	})

	test('Every command of the main groups has an entry', async ({ page }) => {
		await openHelp(page)
		const expected: Record<string, string[]> = {
			'help-group-selection': [
				'select',
				'add-to-selection',
				'rectangle-selection',
				'lasso-selection',
				'duplicate-by-drag',
				'select-all',
				'group',
				'ungroup',
				'lock',
				'delete',
				'cancel-drag',
			],
			'help-group-camera': [
				'pan',
				'zoom',
				'zoom-mouse',
				'navigation',
				'hand-pan',
				'middle-pan',
				'zoom-in',
				'zoom-out',
				'zoom-reset',
				'fit-content',
				'fit-selection',
				'hand-tool',
				'select-tool',
			],
			'help-group-pages': ['previous-page', 'next-page'],
			'help-group-presentation': [
				'present',
				'next-slide',
				'previous-slide',
				'first-slide',
				'last-slide',
				'highlighter',
				'erase-highlights',
				'end-presentation',
			],
			'help-group-history': ['undo', 'redo'],
			'help-group-clipboard': ['cut', 'copy', 'paste', 'duplicate'],
			'help-group-move': ['move-one-step', 'move-ten-steps'],
			'help-group-arrange': [
				'bring-to-front',
				'bring-forward',
				'send-backward',
				'send-to-back',
				'context-menu',
			],
			'help-group-text': [
				'edit-text',
				'bold',
				'italic',
				'underline',
				'heading-1',
				'heading-2',
				'heading-3',
				'bullet-list',
				'align-left',
				'align-center',
				'align-right',
				'finish-editing',
			],
			'help-group-files': ['new', 'open', 'save', 'save-as', 'export'],
		}
		for (const [group, rows] of Object.entries(expected)) {
			const ids = await page
				.getByTestId(group)
				.locator('[data-testid^="help-shortcut-"]')
				.evaluateAll((nodes) =>
					nodes.map((node) =>
						(node.getAttribute('data-testid') ?? '').replace('help-shortcut-', ''),
					),
				)
			expect(ids, group).toEqual(rows)
		}
		expect(await shortcutsPanel(page).locator('[data-testid^="help-shortcut-"]').count()).toBe(64)
	})

	test('Every row shows a label and its keys', async ({ page }) => {
		await openHelp(page)
		const rows = await shortcutsPanel(page)
			.locator('[data-testid^="help-shortcut-"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: node.getAttribute('data-testid') ?? '',
					label: node.querySelector('dt')?.textContent?.trim() ?? '',
					keys: node.querySelector('dd')?.textContent?.trim() ?? '',
				})),
			)
		for (const row of rows) {
			expect(row.label, row.id).not.toBe('')
			expect(row.keys, row.id).not.toBe('')
		}
		const labels = rows.map((row) => row.label)
		expect(new Set(labels).size).toBe(labels.length)
	})
})

test.describe('The shortcut keys are the ones of the platform', () => {
	test('The accelerator reads Cmd on macOS and Ctrl elsewhere', async ({ page }) => {
		await openHelp(page)
		const mac = await isMac(page)
		const accelerator = mac ? 'Cmd' : 'Ctrl'
		const other = mac ? 'Ctrl' : 'Cmd'
		await expect(page.getByTestId('help-shortcut-select-all').locator('dd')).toHaveText(
			`${accelerator}+A`,
		)
		await expect(page.getByTestId('help-shortcut-save-as').locator('dd')).toHaveText(
			`Shift+${accelerator}+S`,
		)
		const all = await shortcutsPanel(page)
			.locator('[data-testid^="help-shortcut-"] dd')
			.evaluateAll((nodes) => nodes.map((node) => node.textContent ?? ''))
		expect(all.filter((keys) => keys.includes(`${other}+`))).toEqual([])
	})

	test('The Control key of the lasso stays Control', async ({ page }) => {
		await openHelp(page)
		const mac = await isMac(page)
		const lasso = page.getByTestId('help-shortcut-lasso-selection').locator('dd')
		await expect(lasso).toHaveText('Control+Drag')
		if (mac) await expect(lasso).not.toContainText('Cmd')
	})

	test('The page keys keep their names', async ({ page }) => {
		// The platform of the session (the unit test of `shortcuts.ts` renders both platforms).
		await openHelp(page)
		const previous = page.getByTestId('help-shortcut-previous-page').locator('dd')
		const next = page.getByTestId('help-shortcut-next-page').locator('dd')
		await expect(previous).toHaveText('Page Up')
		await expect(next).toHaveText('Page Down')
		for (const keys of [previous, next]) {
			await expect(keys).not.toContainText('Cmd')
			await expect(keys).not.toContainText('Ctrl')
		}
	})

	test('The presentation keys keep their names', async ({ page }) => {
		// The platform of the session (the unit test of `shortcuts.ts` renders both platforms).
		await openHelp(page)
		const keys = (id: string) => page.getByTestId(`help-shortcut-${id}`).locator('dd')
		await expect(keys('next-slide')).toContainText('Space')
		await expect(keys('first-slide')).toHaveText('Home')
		await expect(keys('last-slide')).toHaveText('End')
		for (const id of ['next-slide', 'first-slide', 'last-slide']) {
			await expect(keys(id)).not.toContainText('Cmd')
			await expect(keys(id)).not.toContainText('Ctrl')
		}
		const accelerator = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		await expect(keys('present')).toHaveText(`${accelerator}+Enter`)
	})

	test('The stacking keys keep their names', async ({ page }) => {
		// The platform of the session (the unit test of `shortcuts.ts` renders both platforms).
		await openHelp(page)
		const forward = page.getByTestId('help-shortcut-bring-forward').locator('dd')
		const menu = page.getByTestId('help-shortcut-context-menu').locator('dd')
		await expect(forward).toHaveText('Alt+]')
		await expect(menu).toHaveText('Right click, Shift+F10, Menu')
		for (const keys of [forward, menu]) {
			await expect(keys).not.toContainText('Cmd')
			await expect(keys).not.toContainText('Ctrl')
		}
	})

	test('Redo shows the combinations of its platform', async ({ page }) => {
		await openHelp(page)
		const mac = await isMac(page)
		await expect(page.getByTestId('help-shortcut-redo').locator('dd')).toHaveText(
			mac ? 'Shift+Cmd+Z' : 'Shift+Ctrl+Z, Ctrl+Y',
		)
	})
})

test.describe('The Licenses tab credits every part of the application', () => {
	test.beforeEach(async ({ page }) => {
		await openHelp(page)
		await licensesTab(page).click()
		await expect(licensesPanel(page)).toBeVisible()
	})

	test('The Licenses tab lists every credit', async ({ page }) => {
		const names = await page
			.getByTestId('help-credits')
			.locator('li')
			.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid') ?? ''))
		expect(names).toEqual([
			'help-credit-application',
			'help-credit-unfix',
			'help-credit-cards',
			'help-credit-fonts',
			'help-credit-roboto',
			'help-credit-selawik',
			'help-credit-avatars',
			'help-credit-lucide',
			'help-credit-tabler',
			'help-credit-drawings',
		])
	})

	test('Each credit names its license and its source', async ({ page }) => {
		for (const id of [
			'application',
			'unfix',
			'cards',
			'fonts',
			'roboto',
			'selawik',
			'avatars',
			'lucide',
			'tabler',
			'drawings',
		]) {
			await expect(page.getByTestId(`help-credit-name-${id}`), id).not.toBeEmpty()
			await expect(page.getByTestId(`help-credit-source-${id}`), id).not.toBeEmpty()
			await expect(page.getByTestId(`help-credit-license-${id}`), id).not.toBeEmpty()
		}
	})

	test('The application credit names its author and its license', async ({ page }) => {
		await expect(page.getByTestId('help-credit-name-application')).toHaveText('TimeToUnfix')
		await expect(page.getByTestId('help-credit-source-application')).toHaveText(
			"Marc Dugué, Le sens de l'IA",
		)
		await expect(page.getByTestId('help-credit-license-application')).toHaveText(
			'MIT OR Apache-2.0',
		)
	})

	test('The unFIX credit names unFIX and its license', async ({ page }) => {
		await expect(page.getByTestId('help-credit-source-unfix')).toHaveText('unFIX / M3K')
		await expect(page.getByTestId('help-credit-license-unfix')).toHaveText('CC BY-NC-SA')
	})

	test('The cards credit names the cards and their license', async ({ page }) => {
		await expect(page.getByTestId('help-credits').locator('li').nth(2)).toHaveAttribute(
			'data-testid',
			'help-credit-cards',
		)
		await expect(page.getByTestId('help-credit-name-cards')).toHaveText('Official unFIX cards')
		await expect(page.getByTestId('help-credit-source-cards')).toHaveText('unFIX / M3K (© M3K)')
		await expect(page.getByTestId('help-credit-license-cards')).toHaveText('CC BY-NC-SA')
	})

	test('The fonts credit names the four fonts', async ({ page }) => {
		const name = page.getByTestId('help-credit-name-fonts')
		for (const font of ['Inter', 'Lora', 'Caveat', 'JetBrains Mono'])
			await expect(name).toContainText(font)
		await expect(page.getByTestId('help-credit-license-fonts')).toHaveText('SIL OFL 1.1')
	})

	test('The sign-in fonts credits name Roboto and Selawik', async ({ page }) => {
		const credits = page.getByTestId('help-credits').locator('li')
		await expect(credits.nth(4)).toHaveAttribute('data-testid', 'help-credit-roboto')
		await expect(credits.nth(5)).toHaveAttribute('data-testid', 'help-credit-selawik')
		await expect(page.getByTestId('help-credit-name-roboto')).toHaveText('Roboto')
		await expect(page.getByTestId('help-credit-source-roboto')).toHaveText('@fontsource')
		await expect(page.getByTestId('help-credit-license-roboto')).toHaveText('SIL OFL 1.1')
		await expect(page.getByTestId('help-credit-name-selawik')).toHaveText('Selawik')
		await expect(page.getByTestId('help-credit-source-selawik')).toHaveText('Microsoft')
		await expect(page.getByTestId('help-credit-license-selawik')).toHaveText('SIL OFL 1.1')
	})

	test('The avatars credit names Fluent Emoji', async ({ page }) => {
		await expect(page.getByTestId('help-credit-name-avatars')).toHaveText('Fluent Emoji')
		await expect(page.getByTestId('help-credit-license-avatars')).toHaveText('MIT')
	})

	test('The pictograms credit names Lucide, Tabler and the drawings of the project', async ({
		page,
	}) => {
		await expect(page.getByTestId('help-credit-name-lucide')).toHaveText('Lucide')
		await expect(page.getByTestId('help-credit-license-lucide')).toHaveText('ISC')
		await expect(page.getByTestId('help-credit-name-tabler')).toHaveText('Tabler Icons')
		await expect(page.getByTestId('help-credit-license-tabler')).toHaveText('MIT')
		await expect(page.getByTestId('help-credit-name-drawings')).toContainText('Drawings')
		await expect(page.getByTestId('help-credit-license-drawings')).toHaveText('MIT')
	})

	test('The credits do not change with the language', async ({ browser }) => {
		const read = async (locale: string) => {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await openHelp(page)
			await licensesTab(page).click()
			const credits = await page
				.getByTestId('help-credits')
				.locator('li')
				.evaluateAll((nodes) =>
					nodes.map((node) => ({
						name: node.querySelector('strong')?.textContent ?? '',
						fields: [
							...node.querySelectorAll(
								'[data-testid^="help-credit-source-"], [data-testid^="help-credit-license-"]',
							),
						].map((field) => field.textContent ?? ''),
						link: node.querySelector('a')?.getAttribute('href') ?? '',
					})),
				)
			await context.close()
			return credits
		}
		expect(await read('fr-FR')).toEqual(await read('en-US'))
	})
})

test.describe('The credits open their links outside the application', () => {
	const UNFIX = 'https://unfix.com/'

	test.beforeEach(async ({ page }) => {
		await openHelp(page)
		await licensesTab(page).click()
	})

	test('A link opens outside the page', async ({ page }) => {
		await page.evaluate(() => {
			const w = window as unknown as { __opened: string[]; open: (url: string) => null }
			w.__opened = []
			w.open = (url: string) => {
				w.__opened.push(url)
				return null
			}
		})
		await page.getByTestId('help-credit-link-unfix').click()
		expect(
			await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened),
		).toEqual([UNFIX])
		expect(page.context().pages()).toHaveLength(1)
		await expect(licensesPanel(page)).toBeVisible()
		await expect(page.getByTestId('board')).toBeVisible()
	})

	test('Every credit has its own link', async ({ page }) => {
		const links = await page
			.getByTestId('help-credits')
			.locator('a')
			.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href') ?? ''))
		expect(links).toEqual([
			'https://github.com/marcdugue-hub/TimetoUnfix',
			'https://unfix.com/',
			'https://unfix.com/',
			'https://fontsource.org/',
			'https://fontsource.org/fonts/roboto',
			'https://github.com/microsoft/Selawik',
			'https://github.com/microsoft/fluentui-emoji',
			'https://lucide.dev/',
			'https://tabler.io/icons',
			'https://github.com/marcdugue-hub/TimetoUnfix',
		])
	})
})

// The old product name, in two pieces so that no file holds it (tooling/scripts/old-name.test.ts).
const OLD_NAME = ['unFIX', 'board'].join(' ').toLowerCase()

test.describe('The dialog shows the version of the application', () => {
	const version = (
		JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
			version: string
		}
	).version

	test('The version is the one of the application', async ({ page }) => {
		await openHelp(page)
		const shortcuts = await page.getByTestId('help-version').textContent()
		expect(shortcuts).toContain(version)
		expect(shortcuts?.split(version)).toHaveLength(2)
		await licensesTab(page).click()
		await expect(page.getByTestId('help-version')).toHaveText(shortcuts ?? '')
	})

	test('The version is shown with the product name', async ({ page }) => {
		await openHelp(page)
		const dialog = page.getByRole('dialog')
		for (const tab of [shortcutsTab, licensesTab]) {
			await tab(page).click()
			const line = (await page.getByTestId('help-version').textContent()) ?? ''
			expect(line.startsWith('TimeToUnfix')).toBe(true)
			expect(((await dialog.textContent()) ?? '').toLowerCase()).not.toContain(OLD_NAME)
		}
	})
})
