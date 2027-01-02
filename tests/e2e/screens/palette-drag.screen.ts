import { expect, type Page, test } from '@playwright/test'
import {
	bar,
	base,
	dragTile,
	ghostBox,
	openEditor,
	readGuides,
	readShapes,
	seed,
	selectedIds,
	setCamera,
	toScreen,
} from '../helpers'
import { capture } from './capture'

/**
 * A Base holding a Crew bar, and the point where the Crew tile is held: the left edge of the
 * ghost (452 wide) 3 screen pixels to the right of the bar's left edge (354), inside the Base.
 */
async function board(page: Page) {
	await openEditor(page)
	await seed(page, {
		shapes: [base('A', 300, 60, 560, 560), bar('C', 'A', 354, 200, 452, 44)],
		settings: { nonOverlap: true },
	})
	await setCamera(page, { x: 0, y: 0, zoom: 1 })
	return toScreen(page, { x: 357 + 226, y: 380 })
}

test('palette-drag [default]', async ({ page }) => {
	const held = await board(page)
	await dragTile(page, 'crewBar', held, { hold: true })
	await expect.poll(() => ghostBox(page)).not.toBeNull()
	expect((await readGuides(page)).lines.some((l) => l.axis === 'vertical' && l.at === 354)).toBe(
		true,
	)
	await capture(page, 'palette-drag', 'default')
	await page.mouse.up()
})

test('palette-drop [default]', async ({ page }) => {
	const held = await board(page)
	await dragTile(page, 'crewBar', held)
	const created = (await readShapes(page)).find((s) => s.id !== 'A' && s.id !== 'C')
	if (!created) throw new Error('no bar dropped')
	expect(created.parent).toBe('A')
	expect(await selectedIds(page)).toEqual([created.id])
	expect(await ghostBox(page)).toBeNull()
	expect((await readGuides(page)).lines).toEqual([])
	// The pointer leaves the board, so that no hover hides the selection.
	await page.mouse.move(5, 5)
	await capture(page, 'palette-drop', 'default')
})
