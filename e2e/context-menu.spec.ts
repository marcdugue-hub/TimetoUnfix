import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
import {
	click,
	openEditor,
	postIt,
	readHistory,
	readShape,
	readShapes,
	redo,
	seed,
	selectedIds,
	toScreen,
	undo,
} from './helpers'

/**
 * The context menus of change `board-context-menu`: the clipboard items and Delete of the menu of
 * the selection, the board menu of an empty place, and the undo step of every command.
 */

const menu = (page: Page) => page.getByTestId('context-menu')
const item = (page: Page, id: string) => page.getByTestId(`context-menu-${id}`)

/** A right click at a document point; returns the client point it pressed. */
async function rightClick(
	page: Page,
	at: { x: number; y: number },
): Promise<{ x: number; y: number }> {
	const s = await toScreen(page, at)
	await page.mouse.click(s.x, s.y, { button: 'right' })
	return s
}

/** The number of steps undo can take back. */
async function steps(page: Page): Promise<number> {
	return (await readHistory(page)).undo
}

/** The shape, locked. */
function locked(shape: Shape): Shape {
	return { ...shape, locked: true }
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Cut and Delete of the context menu are disabled on a locked selection', () => {
	test('Cut and Delete are disabled on a locked Post-it', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		await expect(item(page, 'cut')).toHaveAttribute('aria-disabled', 'true')
		await expect(item(page, 'delete')).toHaveAttribute('aria-disabled', 'true')
		for (const id of ['copy', 'duplicate', 'lock'])
			await expect(item(page, id)).toHaveAttribute('aria-disabled', 'false')
		await expect(item(page, 'lock')).toContainText('Unlock')
		// Playwright waits for an aria-disabled element to be enabled: the press is forced.
		await item(page, 'delete').click({ force: true })
		await expect(menu(page)).toBeVisible()
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['P'])
	})

	test('Cut and Delete are enabled on a partly locked selection', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('L', 100, 100)), postIt('U', 500, 100)] })
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 600, y: 200 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['L', 'U'])
		await rightClick(page, { x: 600, y: 200 })
		await expect(item(page, 'cut')).toHaveAttribute('aria-disabled', 'false')
		await expect(item(page, 'delete')).toHaveAttribute('aria-disabled', 'false')
		await item(page, 'delete').click()
		await expect(menu(page)).toHaveCount(0)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['L'])
	})

	test('Unlocking from the menu enables Cut and Delete', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		await expect(item(page, 'cut')).toHaveAttribute('aria-disabled', 'true')
		await item(page, 'lock').click()
		await expect.poll(async () => (await readShape(page, 'P')).locked === true).toBe(false)
		await rightClick(page, { x: 200, y: 200 })
		await expect(item(page, 'cut')).toHaveAttribute('aria-disabled', 'false')
		await expect(item(page, 'delete')).toHaveAttribute('aria-disabled', 'false')
	})
})

test.describe('A command chosen in a menu is the undo step of its shortcut', () => {
	test('Delete from the menu is undone in one step', async ({ page }) => {
		await seed(page, { shapes: [postIt('A', 100, 100), postIt('B', 500, 100)] })
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 600, y: 200 }, { shift: true })
		const before = await steps(page)
		await rightClick(page, { x: 200, y: 200 })
		await item(page, 'delete').click()
		expect(await readShapes(page)).toEqual([])
		expect(await steps(page)).toBe(before + 1)
		await undo(page)
		const back = await readShapes(page)
		expect(back.map((s) => [s.id, s.x, s.y])).toEqual([
			['A', 100, 100],
			['B', 500, 100],
		])
		await redo(page)
		expect(await readShapes(page)).toEqual([])
	})
})
