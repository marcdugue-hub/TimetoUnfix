import type { ElectronApplication, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	click,
	dragShapeBy,
	modifier,
	readHistory,
	readShape,
	readShapes,
	redo,
	seed,
	undo,
	WORLD,
} from '../e2e/helpers'
import { launch } from './helpers/app'
import { stubDialogs } from './helpers/dialogs'
import { chooseMenuItem } from './helpers/menu'

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }

async function start(): Promise<{ app: ElectronApplication; page: Page }> {
	const { app, page } = await launch()
	await page.waitForFunction(() => window.__e2e?.ready === true)
	// These tests are about undo, not about the alignment guides, which snap a drag by a few units
	// next to another shape (`alignment-guides`): the guides are off so that the drags stay exact.
	await seed(page, { ...WORLD, settings: { nonOverlap: true, guides: false } })
	return { app, page }
}

const xOf = async (page: Page, id: string) => (await readShape(page, id)).x

test.describe('Undo and redo work from the menu and the keyboard', () => {
	test('Undo from the keyboard', async () => {
		const { app, page } = await start()
		try {
			const x0 = await xOf(page, 'B')
			await dragShapeBy(page, 'B', { x: 100, y: 0 }, B_OUTLINE)
			expect(await xOf(page, 'B')).toBe(x0 + 100)
			await undo(page)
			expect(await xOf(page, 'B')).toBe(x0)
			expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		} finally {
			await app.close()
		}
	})

	test('Redo from the keyboard', async () => {
		const { app, page } = await start()
		try {
			const x0 = await xOf(page, 'B')
			await dragShapeBy(page, 'B', { x: 100, y: 0 }, B_OUTLINE)
			await undo(page)
			await redo(page)
			expect(await xOf(page, 'B')).toBe(x0 + 100)
			expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
			// Ctrl+Y is the other redo, on every platform.
			await undo(page)
			await page.keyboard.press('Control+y')
			expect(await xOf(page, 'B')).toBe(x0 + 100)
		} finally {
			await app.close()
		}
	})

	test('Undo and redo from the menu', async () => {
		const { app, page } = await start()
		try {
			const x0 = await xOf(page, 'B')
			await dragShapeBy(page, 'B', { x: 100, y: 0 }, B_OUTLINE)
			await chooseMenuItem(app, 'undo')
			await expect.poll(() => xOf(page, 'B')).toBe(x0)
			expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
			await chooseMenuItem(app, 'redo')
			await expect.poll(() => xOf(page, 'B')).toBe(x0 + 100)
			expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		} finally {
			await app.close()
		}
	})

	test('The shortcut is not run twice', async () => {
		const { app, page } = await start()
		try {
			const x0 = await xOf(page, 'B')
			const y0 = (await readShape(page, 'B')).y
			await dragShapeBy(page, 'B', { x: 0, y: 150 }, B_OUTLINE)
			await dragShapeBy(page, 'B', { x: 100, y: 0 }, { x: 500, y: 350 })
			expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
			await undo(page)
			expect(await readHistory(page)).toEqual({ undo: 1, redo: 1 })
			// Only the second drag is undone; the menu entry is not a second path for the same key.
			expect(await xOf(page, 'B')).toBe(x0)
			expect((await readShape(page, 'B')).y).toBe(y0 + 150)
			await chooseMenuItem(app, 'undo')
			await expect.poll(async () => (await readShape(page, 'B')).y).toBe(y0)
			expect(await readHistory(page)).toEqual({ undo: 0, redo: 2 })
		} finally {
			await app.close()
		}
	})

	test('Duplicate, Save and Open from the keyboard', async () => {
		const { app, page } = await start()
		const dialogs = await stubDialogs(app)
		try {
			const mod = await modifier(page)
			await click(page, A_OUTLINE)
			const n = (await readShapes(page)).length
			await page.keyboard.press(`${mod}+d`)
			expect((await readShapes(page)).length).toBeGreaterThan(n)
			const after = (await readShapes(page)).length
			// A first Save, with no file yet, and Open each ask the shell for one native dialog (answered
			// with a cancel here), and the page shows no chooser or download of its own.
			await page.keyboard.press(`${mod}+s`)
			await expect.poll(() => dialogs.counts()).toEqual({ open: 0, save: 1 })
			await page.keyboard.press(`${mod}+o`)
			await expect.poll(() => dialogs.counts()).toEqual({ open: 1, save: 1 })
			// And from the menu, once each, with the same effect.
			await chooseMenuItem(app, 'save')
			await chooseMenuItem(app, 'open')
			await expect.poll(() => dialogs.counts()).toEqual({ open: 2, save: 2 })
			await chooseMenuItem(app, 'duplicate')
			await expect.poll(async () => (await readShapes(page)).length).toBeGreaterThan(after)
			// Each Duplicate is one undoable step (Save and Open leave no step), the same as in the browser.
			expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
			await undo(page)
			await undo(page)
			expect((await readShapes(page)).length).toBe(n)
		} finally {
			await app.close()
			await dialogs.dispose()
		}
	})

	test('Save, Save As and Open from the File menu', async () => {
		const { app, page } = await start()
		const dialogs = await stubDialogs(app)
		try {
			await dragShapeBy(page, 'B', { x: 100, y: 0 }, B_OUTLINE)
			const history = await readHistory(page)
			const shapes = await readShapes(page)
			// Each entry does what its shortcut does, once: a dialog for each (answered with a cancel).
			await chooseMenuItem(app, 'save')
			await expect.poll(() => dialogs.counts()).toEqual({ open: 0, save: 1 })
			await chooseMenuItem(app, 'saveAs')
			await expect.poll(() => dialogs.counts()).toEqual({ open: 0, save: 2 })
			await chooseMenuItem(app, 'open')
			await expect.poll(() => dialogs.counts()).toEqual({ open: 1, save: 2 })
			await page.waitForTimeout(300)
			expect(await dialogs.counts()).toEqual({ open: 1, save: 2 })
			expect(await readHistory(page)).toEqual(history)
			expect(await readShapes(page)).toEqual(shapes)
		} finally {
			// The drag left the document modified: closing the window asks (spec `desktop-shell`),
			// and the test is over, so the answer discards the work.
			await dialogs.answerMessageBox(1)
			await app.close()
			await dialogs.dispose()
		}
	})
})
