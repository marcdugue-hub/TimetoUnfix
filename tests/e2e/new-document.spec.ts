import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	base,
	drag,
	keyCanceled,
	modifier,
	openEditor,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	saveFile,
	seed,
	selectedIds,
	undo,
	watchClipboard,
	wheel,
} from './helpers'

/**
 * The starting Base: the `baseStronglyAligned` row of the definitions, at the document origin
 * (`starter-board`).
 */
const STARTING = {
	id: 'baseStronglyAligned-0',
	kind: 'baseStronglyAligned',
	x: 0,
	y: 0,
	w: 416,
	h: 400,
}

const alert = (page: Page) => page.getByRole('alert')

/** Asserts that a document holds exactly the starting Base, with no parent and no label. */
function expectStartingBoard(shapes: Shape[]): void {
	expect(shapes).toHaveLength(1)
	expect(shapes[0]).toMatchObject(STARTING)
	expect(shapes[0]?.parent ?? undefined).toBeUndefined()
	expect(shapes[0]?.text ?? undefined).toBeUndefined()
}

/** How a test asks for the New command: the toolbar button, or the keyboard shortcut. */
type NewVia = 'button' | 'keyboard'

/**
 * Asks for New and returns the page of the window that opens on the starting board, once its
 * board is ready. The window where the command was asked for is left as it is.
 */
async function newWindow(page: Page, via: NewVia = 'button'): Promise<Page> {
	const popup = page.waitForEvent('popup')
	if (via === 'button') await page.getByTestId('new-button').click()
	else await page.keyboard.press(`${await modifier(page)}+n`)
	const opened = await popup
	await opened.waitForFunction(() => window.__e2e?.ready === true)
	return opened
}

test.describe('Starting a new document in a new window', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('New opens a window on the starting board', async ({ page }) => {
		const opened = await newWindow(page)
		expectStartingBoard(await readShapes(opened))
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		expect(await selectedIds(opened)).toEqual([])
		expect(await opened.getByTestId('palette').locator('[aria-pressed="true"]').count()).toBe(0)
		await undo(opened)
		expectStartingBoard(await readShapes(opened))
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
	})

	test('New leaves the current window as it is', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await drag(page, { x: 100, y: 200 }, { x: 160, y: 200 })
		await wheel(page, { x: 400, y: 300 }, { x: 50, y: 80 })
		const before = {
			document: await readDocument(page),
			selection: await selectedIds(page),
			camera: await readCamera(page),
			history: await readHistory(page),
		}
		expect(before.selection).toEqual(['A'])
		expect(before.history.undo).toBeGreaterThan(0)
		await newWindow(page)
		expect(await readDocument(page)).toEqual(before.document)
		expect(await selectedIds(page)).toEqual(before.selection)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await readHistory(page)).toEqual(before.history)
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
	})

	test('Two New commands give two windows', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const before = await readDocument(page)
		const first = await newWindow(page)
		const second = await newWindow(page)
		expectStartingBoard(await readShapes(first))
		expectStartingBoard(await readShapes(second))
		expect(first).not.toBe(second)
		expect(await readDocument(page)).toEqual(before)
		expect(page.context().pages()).toHaveLength(3)
	})

	test('New opens a window from a blank one', async ({ page }) => {
		expect(await readShapes(page)).toEqual([])
		const opened = await newWindow(page)
		expectStartingBoard(await readShapes(opened))
		expect(await readShapes(page)).toEqual([])
	})

	test('New from the keyboard', async ({ page }) => {
		await watchClipboard(page)
		const opened = await newWindow(page, 'keyboard')
		expectStartingBoard(await readShapes(opened))
		expect(await keyCanceled(page, 'n')).toBe(true)
	})

	test('A new window speaks English on a French host', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		const french = await context.newPage()
		await openEditor(french)
		const opened = await newWindow(french)
		expectStartingBoard(await readShapes(opened))
		await expect(opened.locator('html')).toHaveAttribute('lang', 'en')
		await expect(opened.getByTestId('open-button')).toHaveAttribute('aria-label', 'Open')
		await expect(opened.getByTestId('new-button')).toHaveAttribute('aria-label', 'New')
		// The document records no language: it is the absence that reads as English.
		expect((await readDocument(opened)).language).toBeUndefined()
		expect(readTtufx((await saveFile(opened)).bytes).document).not.toHaveProperty('language')
		await context.close()
	})

	test('A new window has no file', async ({ page }) => {
		const opened = await newWindow(page)
		expect((await saveFile(opened)).name).toBe('untitled.ttufx')
		// The window where New was asked keeps its own file name.
		expect((await saveFile(page)).name).toBe('untitled.ttufx')
	})

	test('A blocked New window offers a link', async ({ page }) => {
		await page.evaluate(() => {
			const w = window as unknown as { __open: typeof window.open }
			w.__open = window.open
			window.open = () => null
		})
		await page.getByTestId('new-button').click()
		await expect(alert(page)).toContainText('blocked')
		const link = page.getByTestId('file-alert-link')
		await expect(link).toBeVisible()
		await expect(link).toHaveText('Open the window')
		expect(page.context().pages()).toHaveLength(1)
		await page.evaluate(() => {
			window.open = (window as unknown as { __open: typeof window.open }).__open
		})
		const popup = page.waitForEvent('popup')
		await link.click()
		const opened = await popup
		await opened.waitForFunction(() => window.__e2e?.ready === true)
		expectStartingBoard(await readShapes(opened))
		expect(page.context().pages()).toHaveLength(2)
		await expect(alert(page)).toHaveCount(0)
	})
})
