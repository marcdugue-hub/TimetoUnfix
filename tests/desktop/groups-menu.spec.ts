import { expect, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import { bar, click, readDocument, readHistory, seed, selectedIds, undo } from '../e2e/helpers'
import { launch } from './helpers/app'
import { chooseMenuItem, chooseMenuLanguage, focusWindow, menuItems } from './helpers/menu'

const A = { x: 360, y: 220 }
const B = { x: 360, y: 320 }

const DOC: Document = {
	shapes: [bar('a', undefined, 300, 200, 120, 40), bar('b', undefined, 300, 300, 120, 40)],
}

const groups = async (page: import('@playwright/test').Page) =>
	(await readDocument(page)).groups ?? []

test.describe('Group and Ungroup reach the board from the Edit menu', () => {
	test('Group and Ungroup from the Edit menu', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await click(page, A)
			await click(page, B, { shift: true })
			expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
			await chooseMenuItem(app, 'group')
			await expect.poll(async () => (await groups(page)).length, { timeout: 2000 }).toBe(1)
			await chooseMenuItem(app, 'ungroup')
			await expect.poll(async () => (await groups(page)).length).toBe(0)
			expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
		} finally {
			await app.close()
		}
	})

	test('The menu shows the accelerators of Group and Ungroup', async () => {
		const { app } = await launch()
		try {
			const items = await menuItems(app)
			const group = items.find((i) => i.id === 'group')
			const ungroup = items.find((i) => i.id === 'ungroup')
			expect(group?.accelerator).toBe('CmdOrCtrl+G')
			expect(group?.registerAccelerator).toBe(false)
			expect(ungroup?.accelerator).toBe('Shift+CmdOrCtrl+G')
			expect(ungroup?.registerAccelerator).toBe(false)
			// After Duplicate, in the Edit menu.
			const ids = items.map((i) => i.id)
			expect(ids.indexOf('group')).toBe(ids.indexOf('duplicate') + 1)
			expect(ids.indexOf('ungroup')).toBe(ids.indexOf('group') + 1)
		} finally {
			await app.close()
		}
	})

	test('The French menu names Group and Ungroup', async () => {
		const { app, page } = await launch({ lang: 'fr' })
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await focusWindow(app, page)
			await chooseMenuLanguage(app, 'fr')
			const items = await menuItems(app)
			expect(items.find((i) => i.id === 'group')?.label).toBe('Grouper')
			expect(items.find((i) => i.id === 'ungroup')?.label).toBe('Dégrouper')
		} finally {
			await app.close()
		}
	})

	test('A group command from the menu is one undo step', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await click(page, A)
			await click(page, B, { shift: true })
			expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
			await chooseMenuItem(app, 'group')
			await expect.poll(async () => (await groups(page)).length, { timeout: 2000 }).toBe(1)
			await undo(page)
			expect(await groups(page)).toHaveLength(0)
			expect((await readHistory(page)).undo).toBe(0)
		} finally {
			await app.close()
		}
	})
})
