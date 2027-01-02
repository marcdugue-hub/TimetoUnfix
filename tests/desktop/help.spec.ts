import { chooseMenuItem, chooseMenuLanguage, menuItems } from './helpers/menu'
import { expect, test } from './helpers/session'

/**
 * The Help menu of the desktop app (change `help-dialog`, spec `desktop-shell`). Choosing the entry
 * presses the `?` key in the focused window, exactly as the keyboard does, so the command has one
 * path and can never open two dialogs (design D8).
 */
test.describe('The Help menu opens the Help dialog', () => {
	test('Help from the menu opens the dialog', async ({ start }) => {
		const s = await start()
		const before = await s.page.evaluate(() => window.__e2e?.readDocument())
		await chooseMenuItem(s.app, 'help')
		await expect(s.page.getByTestId('help-dialog')).toBeVisible()
		await expect(s.page.getByTestId('help-tab-shortcuts')).toHaveAttribute('aria-selected', 'true')
		await expect(s.page.getByTestId('help-group-selection')).toBeVisible()
		// No other window, and the document and the history as they were.
		expect(s.app.windows()).toHaveLength(1)
		expect(await s.page.evaluate(() => window.__e2e?.readDocument())).toEqual(before)
		expect(await s.page.evaluate(() => window.__e2e?.readHistory())).toEqual({
			undo: 0,
			redo: 0,
		})
	})

	test('The Help menu is the last menu of the bar', async ({ start }) => {
		const s = await start()
		const last = await s.app.evaluate(({ Menu }) => {
			const items = Menu.getApplicationMenu()?.items ?? []
			const menu = items[items.length - 1]
			const submenu = menu?.submenu?.items ?? []
			return {
				label: menu?.label,
				entries: submenu.map((item) => ({
					id: item.id,
					label: item.label,
					accelerator: item.accelerator,
					registerAccelerator: item.registerAccelerator,
				})),
			}
		})
		expect(last.label).toBe('Help')
		expect(last.entries).toHaveLength(1)
		expect(last.entries[0]?.id).toBe('help')
		expect(last.entries[0]?.label).toBe('Help')
		// Electron answers `null` for an item that was given no accelerator at all.
		expect(last.entries[0]?.accelerator ?? null).toBeNull()
		expect(last.entries[0]?.registerAccelerator).toBe(false)
	})

	test('The French menu names Help', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await chooseMenuLanguage(s.app, 'fr')
		const labels = await s.app.evaluate(({ Menu }) => {
			const items = Menu.getApplicationMenu()?.items ?? []
			const menu = items[items.length - 1]
			return {
				menu: menu?.label,
				entry: menu?.submenu?.items[0]?.label,
			}
		})
		expect(labels).toEqual({ menu: 'Aide', entry: 'Aide' })
		// The item keeps its id, which does not depend on the language.
		expect((await menuItems(s.app)).some((item) => item.id === 'help')).toBe(true)
	})

	test('The dialog of the menu is one dialog', async ({ start }) => {
		const s = await start()
		await chooseMenuItem(s.app, 'help')
		await expect(s.page.getByTestId('help-dialog')).toBeVisible()
		await s.page.getByTestId('help-tab-licenses').click()
		await expect(s.page.getByTestId('help-panel-licenses')).toBeVisible()
		await chooseMenuItem(s.app, 'help')
		await expect(s.page.locator('dialog[open]')).toHaveCount(1)
		await expect(s.page.getByTestId('help-tab-licenses')).toHaveAttribute('aria-selected', 'true')
	})
})
