import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	click,
	freeText,
	modifier,
	openEditor,
	postIt,
	readHistory,
	readShape,
	seed,
	selectedIds,
} from './helpers'

/** The lock shortcut, as the user presses it: Cmd+Shift+L on macOS, Ctrl+Shift+L elsewhere. */
async function lockShortcut(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+Shift+l`)
}

/** True when the element is locked, as the document holds it. */
async function isLocked(page: Page, id: string): Promise<boolean> {
	return (await readShape(page, id)).locked === true
}

/** The padlock drawn on an element. */
const padlock = (page: Page, id: string) => page.getByTestId(`lock-${id}`)

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The selection is locked and unlocked with one command', () => {
	test('The shortcut locks the selected Post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(true)
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(padlock(page, 'P')).toBeVisible()
	})

	test('The shortcut unlocks a locked selection', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100), locked: true }] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(padlock(page, 'P')).toBeVisible()
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(false)
		await expect(padlock(page, 'P')).toHaveCount(0)
	})

	test('A mixed selection is locked whole', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 100, 100), locked: true }, freeText('T', 500, 100)],
		})
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 550, y: 110 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'T'])
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'T')).toBe(true)
		expect(await isLocked(page, 'P')).toBe(true)
	})

	test('The shortcut does nothing with no selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		const before = (await readHistory(page)).undo
		await lockShortcut(page)
		await click(page, { x: 200, y: 200 })
		expect(await isLocked(page, 'P')).toBe(false)
		expect((await readHistory(page)).undo).toBe(before)
		await expect(padlock(page, 'P')).toHaveCount(0)
	})
})
