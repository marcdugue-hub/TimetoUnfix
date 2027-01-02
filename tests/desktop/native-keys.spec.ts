import type { ElectronApplication, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	click,
	copiedFragment,
	dragShapeBy,
	editingId,
	editorText,
	postIt,
	readHistory,
	readShape,
	readShapes,
	seed,
	WORLD,
	watchClipboard,
} from '../e2e/helpers'
import { launch } from './helpers/app'
import { stubDialogs } from './helpers/dialogs'
import { bringToFront, OS_KEYS, OS_KEYS_REASON, osKey, osMenu } from './helpers/os'

// The native menu consumes accelerators before the page on some systems; Playwright's keyboard goes
// around the menu, so only a key pressed through the operating system proves the real path. These
// tests do that on macOS, on request (decision 0017, "To check by the owner on a Mac").
test.skip(!OS_KEYS, OS_KEYS_REASON)

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }
const xOf = async (page: Page, id: string) => (await readShape(page, id)).x

async function start(): Promise<{ app: ElectronApplication; page: Page }> {
	const { app, page } = await launch()
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await seed(page, WORLD)
	bringToFront(app)
	await page.waitForTimeout(500)
	return { app, page }
}

test.describe('Real macOS keys and menu (opt-in)', () => {
	test('Undo, redo and Ctrl+Y by real keys, once each', async () => {
		const { app, page } = await start()
		try {
			const x0 = await xOf(page, 'B')
			const y0 = (await readShape(page, 'B')).y
			await dragShapeBy(page, 'B', { x: 0, y: 150 }, B_OUTLINE)
			await dragShapeBy(page, 'B', { x: 100, y: 0 }, { x: 500, y: 350 })
			osKey(app, 'z', ['command'])
			await expect.poll(() => xOf(page, 'B')).toBe(x0)
			// One key, one step: the first drag is still done.
			expect((await readShape(page, 'B')).y).toBe(y0 + 150)
			expect(await readHistory(page)).toEqual({ undo: 1, redo: 1 })
			osKey(app, 'z', ['command', 'shift'])
			await expect.poll(() => xOf(page, 'B')).toBe(x0 + 100)
			expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
			osKey(app, 'z', ['command'])
			await expect.poll(() => xOf(page, 'B')).toBe(x0)
			osKey(app, 'y', ['control'])
			await expect.poll(() => xOf(page, 'B')).toBe(x0 + 100)
			expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
		} finally {
			await app.close()
		}
	})

	test('Duplicate, Save and Open by real keys, once each, no system dialog', async () => {
		const { app, page } = await start()
		const dialogs = await stubDialogs(app)
		try {
			await click(page, A_OUTLINE)
			const n = (await readShapes(page)).length
			osKey(app, 'd', ['command'])
			await expect.poll(async () => (await readShapes(page)).length).toBeGreaterThan(n)
			const after = (await readShapes(page)).length
			osKey(app, 's', ['command'])
			osKey(app, 'o', ['command'])
			await expect.poll(() => dialogs.counts()).toEqual({ save: 1, open: 1 })
			await page.waitForTimeout(500)
			expect(await dialogs.counts()).toEqual({ save: 1, open: 1 })
			expect((await readShapes(page)).length).toBe(after)
		} finally {
			// The duplicate left the document modified: closing the window asks, and the test is
			// over, so the answer discards the work.
			await dialogs.answerMessageBox(1)
			await app.close()
			await dialogs.dispose()
		}
	})

	test('Copy, cut and paste by real keys reach the board', async () => {
		const { app, page } = await start()
		try {
			await seed(page, {
				shapes: [postIt('P', 100, 100), postIt('Q', 500, 100)],
				settings: WORLD.settings,
			})
			await watchClipboard(page)
			await click(page, { x: 200, y: 200 })
			osKey(app, 'c', ['command'])
			await expect.poll(async () => (await copiedFragment(page))?.shapes.length).toBe(1)
			const n = (await readShapes(page)).length
			osKey(app, 'v', ['command'])
			await expect.poll(async () => (await readShapes(page)).length).toBe(n + 1)
			await click(page, { x: 600, y: 200 })
			osKey(app, 'x', ['command'])
			await expect.poll(async () => (await readShapes(page)).some((s) => s.id === 'Q')).toBe(false)
		} finally {
			await app.close()
		}
	})

	test('Edit menu entries chosen with the real menu bar', async () => {
		const { app, page } = await start()
		try {
			const x0 = await xOf(page, 'B')
			await dragShapeBy(page, 'B', { x: 100, y: 0 }, B_OUTLINE)
			osMenu(app, 'Edit', 'Undo')
			await expect.poll(() => xOf(page, 'B')).toBe(x0)
			osMenu(app, 'Edit', 'Redo')
			await expect.poll(() => xOf(page, 'B')).toBe(x0 + 100)
			expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
			await watchClipboard(page)
			await click(page, A_OUTLINE)
			osMenu(app, 'Edit', 'Copy')
			await expect.poll(async () => (await copiedFragment(page))?.shapes.length).toBeGreaterThan(0)
			const n = (await readShapes(page)).length
			osMenu(app, 'Edit', 'Paste')
			await expect.poll(async () => (await readShapes(page)).length).toBeGreaterThan(n)
		} finally {
			await app.close()
		}
	})

	test('Undo in an open text undoes the text and not the board', async () => {
		const { app, page } = await start()
		try {
			await seed(page, { shapes: [postIt('P', 100, 100)], settings: WORLD.settings })
			await click(page, { x: 200, y: 200 })
			await page.keyboard.press('Enter')
			expect(await editingId(page)).toBe('P')
			await page.keyboard.type('hello')
			expect(await editorText(page)).toBe('hello')
			const before = await readHistory(page)
			osKey(app, 'z', ['command'])
			await expect.poll(() => editorText(page)).not.toBe('hello')
			// The edit session is still open and the board history was not touched.
			expect(await editingId(page)).toBe('P')
			expect(await readHistory(page)).toEqual(before)
			// The menu entry does the same as the key.
			await page.keyboard.type('world')
			expect(await editorText(page)).toContain('world')
			osMenu(app, 'Edit', 'Undo')
			await expect.poll(async () => (await editorText(page))?.includes('world')).toBe(false)
			expect(await editingId(page)).toBe('P')
		} finally {
			await app.close()
		}
	})
})
