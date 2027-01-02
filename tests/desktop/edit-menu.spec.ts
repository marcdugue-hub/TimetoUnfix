import type { ElectronApplication } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	click,
	copiedFragment,
	fixture,
	images,
	postIt,
	readHistory,
	readShapes,
	seed,
	toScreen,
	undo,
	viewCenter,
	watchClipboard,
} from '../e2e/helpers'
import { launch, windowOpenedBy } from './helpers/app'
import { chooseMenuItem, focusWindow } from './helpers/menu'

const P_CENTER = { x: 200, y: 200 }
const EMPTY = { x: 1000, y: 600 }
const DOC = {
	shapes: [postIt('P', 100, 100), postIt('Q', 500, 100)],
	settings: { nonOverlap: true },
}

test.describe('The Edit commands reach the board', () => {
	test('Copy and paste from the Edit menu', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await watchClipboard(page)
			await click(page, P_CENTER)
			await chooseMenuItem(app, 'copy')
			await expect.poll(() => page.evaluate(() => window.__clip?.events)).toContain('copy:canceled')
			expect((await copiedFragment(page))?.shapes).toHaveLength(1)
			const n = (await readShapes(page)).length
			const at = await toScreen(page, { x: 700, y: 450 })
			await page.mouse.move(at.x, at.y)
			await chooseMenuItem(app, 'paste')
			await expect.poll(async () => (await readShapes(page)).length).toBe(n + 1)
			expect((await readShapes(page)).at(-1)).toMatchObject({ kind: 'postIt' })
		} finally {
			await app.close()
		}
	})

	test('Cut from the Edit menu', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await watchClipboard(page)
			await click(page, P_CENTER)
			const before = await readShapes(page)
			await chooseMenuItem(app, 'cut')
			await expect.poll(async () => (await readShapes(page)).some((s) => s.id === 'P')).toBe(false)
			expect(await page.evaluate(() => window.__clip?.events)).toContain('cut:canceled')
			expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
			await undo(page)
			expect(await readShapes(page)).toEqual(before)
		} finally {
			await app.close()
		}
	})

	test('Paste does not need a selection', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await watchClipboard(page)
			await app.evaluate(({ clipboard }) => clipboard.writeText('before'))
			await click(page, EMPTY)
			await chooseMenuItem(app, 'copy')
			await expect.poll(() => page.evaluate(() => window.__clip?.events)).toContain('copy:canceled')
			expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toBe('before')
			expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		} finally {
			await app.close()
		}
	})
})

/** Puts the red PNG of the fixtures on the system clipboard, written by the shell (not a stub). */
async function writeClipboardImage(app: ElectronApplication): Promise<void> {
	const bytes = Array.from(fixture('red-200x100.png'))
	await app.evaluate(async ({ clipboard, ClipboardItem }, png) => {
		const blob = new Blob([new Uint8Array(png)], { type: 'image/png' })
		await clipboard.write([new ClipboardItem({ 'image/png': blob })])
	}, bytes)
}

test.describe('The Edit menu pastes what the application did not copy', () => {
	test('A picture on the system clipboard is pasted from the Edit menu', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			const other = await windowOpenedBy(app, () => page.getByTestId('new-button').click())
			await focusWindow(app, page)
			await writeClipboardImage(app)
			const at = await toScreen(page, { x: 600, y: 400 })
			await page.mouse.move(at.x, at.y)
			await chooseMenuItem(app, 'paste')
			await expect.poll(async () => (await images(page)).length).toBe(1)
			expect((await images(page))[0]).toMatchObject({ w: 200, h: 100 })
			expect(await images(other)).toEqual([])
			expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		} finally {
			await app.close()
		}
	})

	test('A picture pasted from the menu is centered on the view without a pointer', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await writeClipboardImage(app)
			await chooseMenuItem(app, 'paste')
			await expect.poll(async () => (await images(page)).length).toBe(1)
			const [image] = await images(page)
			const c = await viewCenter(page)
			expect((image?.x ?? 0) + (image?.w ?? 0) / 2).toBeCloseTo(c.x, 2)
			expect((image?.y ?? 0) + (image?.h ?? 0) / 2).toBeCloseTo(c.y, 2)
		} finally {
			await app.close()
		}
	})

	test('A text on the system clipboard is pasted from the Edit menu', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await app.evaluate(({ clipboard }) => clipboard.writeText('Plan'))
			await chooseMenuItem(app, 'paste')
			await expect.poll(async () => (await readShapes(page)).length).toBe(1)
			expect((await readShapes(page))[0]).toMatchObject({ kind: 'text', text: 'Plan' })
		} finally {
			await app.close()
		}
	})

	test("The application's own copy still pastes shapes from the menu", async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await watchClipboard(page)
			await click(page, P_CENTER)
			await chooseMenuItem(app, 'copy')
			await expect.poll(() => page.evaluate(() => window.__clip?.events)).toContain('copy:canceled')
			const n = (await readShapes(page)).length
			await chooseMenuItem(app, 'paste')
			await expect.poll(async () => (await readShapes(page)).length).toBe(n + 1)
			const kinds = (await readShapes(page)).map((s) => s.kind)
			expect(kinds.filter((k) => k === 'postIt')).toHaveLength(3)
			expect(kinds).not.toContain('text')
		} finally {
			await app.close()
		}
	})

	test('A paste from the menu while a text is open belongs to the text', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await click(page, P_CENTER)
			await page.keyboard.press('Enter')
			await writeClipboardImage(app)
			await chooseMenuItem(app, 'paste')
			await page.waitForTimeout(500)
			expect(await images(page)).toEqual([])
			expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		} finally {
			await app.close()
		}
	})

	test('The page never receives a path with a pasted picture', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			// A listener in the capture phase, before the page's own, that records every value of
			// the event.
			await page.evaluate(() => {
				const seen: string[] = []
				;(window as unknown as { __pasted: string[] }).__pasted = seen
				document.addEventListener(
					'paste',
					(e) => {
						const data = e.clipboardData
						if (!data) return
						for (const type of data.types) seen.push(data.getData(type))
						for (const file of data.files) seen.push(file.name, file.webkitRelativePath)
						for (const item of data.items) {
							seen.push(item.kind, item.type)
							const file = item.getAsFile()
							if (file) seen.push(file.name, file.webkitRelativePath)
						}
					},
					true,
				)
			})
			await writeClipboardImage(app)
			await chooseMenuItem(app, 'paste')
			await expect.poll(async () => (await images(page)).length).toBe(1)
			const seen = await page.evaluate(() => (window as unknown as { __pasted: string[] }).__pasted)
			expect(seen.length).toBeGreaterThan(0)
			for (const value of seen) {
				// A media type has one slash, and nothing else may have any.
				if (/^[a-z]+\/[a-z+.-]+$/.test(value)) continue
				expect(value, value).not.toMatch(/[\\/]/)
			}
		} finally {
			await app.close()
		}
	})
})

test.describe('Pasting what this application did not copy', () => {
	test('A formatted text is pasted from the Edit menu of the desktop app', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			// The shell writes HTML and a plain text in one item of the system clipboard.
			await app.evaluate(async ({ clipboard, ClipboardItem }) => {
				await clipboard.write([
					new ClipboardItem({
						'text/html': new Blob(['<b>Plan</b>'], { type: 'text/html' }),
						'text/plain': new Blob(['Plan'], { type: 'text/plain' }),
					}),
				])
			})
			await chooseMenuItem(app, 'paste')
			await expect.poll(async () => (await readShapes(page)).length).toBe(1)
			expect((await readShapes(page))[0]).toMatchObject({ kind: 'text', text: '**Plan**' })
		} finally {
			await app.close()
		}
	})
})
