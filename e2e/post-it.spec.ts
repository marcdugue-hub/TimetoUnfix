import { expect, test } from '@playwright/test'
import { click, editingId, openEditor, postIt, seed, selectedIds, toScreen, turf } from './helpers'

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Entering the edit mode', () => {
	test('Enter does nothing with two shapes selected', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100), postIt('Q', 400, 100)] })
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 500, y: 200 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'Q'])
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBeNull()
		expect(await selectedIds(page)).toEqual(['P', 'Q'])
	})

	test('Two slow clicks are not a double click', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await page.waitForTimeout(600)
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await editingId(page)).toBeNull()
	})

	test('A double click on a Turf does nothing', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 100, 100, 300, 120)] })
		const at = await toScreen(page, { x: 250, y: 160 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await selectedIds(page)).toEqual(['T'])
		expect(await editingId(page)).toBeNull()
	})
})
