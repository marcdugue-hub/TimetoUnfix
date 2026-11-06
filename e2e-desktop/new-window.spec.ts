import { expect, test } from '@playwright/test'
import { launch } from './helpers/app'
import { stubDialogs } from './helpers/dialogs'
import { chooseMenuItem, chooseMenuLanguage, focusWindow, menuItems } from './helpers/menu'
import { titleOf } from './helpers/session'

test.describe('The File menu starts a new document', () => {
	test('New from the File menu opens a window', async () => {
		// No test hook: the new window shows the production start, its single starting Base.
		const desktop = await launch({ hook: false })
		const dialogs = await stubDialogs(desktop.app)
		try {
			const first = desktop.page
			await expect(first.getByTestId('board')).toBeVisible()
			await expect(first.locator('[data-shape-id]')).toHaveCount(1)

			const opened = desktop.app.waitForEvent('window')
			await chooseMenuItem(desktop.app, 'new')
			const page = await opened
			await expect(page.getByTestId('board')).toBeVisible()
			await expect(page.locator('[data-shape-id]')).toHaveCount(1)
			const kinds = await page
				.locator('[data-shape-id]')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-kind')))
			expect(kinds).toEqual(['baseStronglyAligned'])
			expect(desktop.app.windows()).toHaveLength(2)
			expect(await titleOf(desktop.app, page)).toBe('TimeToUnfix')
			// No native dialog is shown: the shell hands no file to the new window.
			expect(await dialogs.counts()).toEqual({ open: 0, save: 0 })
			// The window where New was asked keeps its own document.
			await expect(first.locator('[data-shape-id]')).toHaveCount(1)
			expect(await titleOf(desktop.app, first)).toBe('TimeToUnfix')
		} finally {
			await desktop.app.close().catch(() => undefined)
			await dialogs.dispose()
		}
	})

	test('The French File menu names New', async () => {
		// A French host: the menu is English until the user chooses Français in the View menu.
		const desktop = await launch({ lang: 'fr' })
		try {
			await desktop.page.waitForFunction(() => window.__e2e?.ready === true)
			await focusWindow(desktop.app, desktop.page)
			expect((await menuItems(desktop.app)).find((i) => i.id === 'new')?.label).toBe('New')
			await chooseMenuLanguage(desktop.app, 'fr')
			expect((await menuItems(desktop.app)).find((i) => i.id === 'new')?.label).toBe('Nouveau')
		} finally {
			await desktop.app.close().catch(() => undefined)
		}
	})
})
