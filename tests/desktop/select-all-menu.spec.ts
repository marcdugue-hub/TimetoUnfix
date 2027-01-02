import { expect, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import { base, readHistory, seed, selectedIds } from '../e2e/helpers'
import { launch } from './helpers/app'
import { chooseMenuItem, chooseMenuLanguage, focusWindow, menuItems } from './helpers/menu'

/** Two Bases, far apart, so that the selection is easy to read. */
const DOC: Document = {
	shapes: [base('A', 100, 100), base('B', 500, 100)],
	settings: { nonOverlap: true },
}

test.describe('Select All reaches the board from the Edit menu', () => {
	test('Select All from the Edit menu selects every shape', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			expect(await selectedIds(page)).toEqual([])
			await chooseMenuItem(app, 'selectAll')
			await expect.poll(async () => (await selectedIds(page)).sort()).toEqual(['A', 'B'])
			expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		} finally {
			await app.close()
		}
	})

	test('The menu shows the accelerator of Select All', async () => {
		const { app } = await launch()
		try {
			const items = await menuItems(app)
			const selectAll = items.find((i) => i.id === 'selectAll')
			expect(selectAll?.accelerator).toBe('CmdOrCtrl+A')
			expect(selectAll?.registerAccelerator).toBe(false)
			// After Paste, in the Edit menu.
			const ids = items.map((i) => i.id)
			expect(ids.indexOf('selectAll')).toBe(ids.indexOf('paste') + 1)
		} finally {
			await app.close()
		}
	})

	test('The French Edit menu names Select All', async () => {
		const { app, page } = await launch({ lang: 'fr' })
		try {
			// A French host gives English; the user chooses Français in the View menu.
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await focusWindow(app, page)
			await chooseMenuLanguage(app, 'fr')
			const items = await menuItems(app)
			expect(items.find((i) => i.id === 'selectAll')?.label).toBe('Tout sélectionner')
		} finally {
			await app.close()
		}
	})
})
