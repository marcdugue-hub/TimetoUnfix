import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	bar,
	base,
	cameraRested,
	click,
	copyShortcut,
	fileAlert,
	freeText,
	isMac,
	make,
	openEditor,
	pasteText,
	png200x100,
	postIt,
	pressEscape,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	redo,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	undo,
	viewCenter,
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

/** A document point where nothing lies in the boards of these tests. */
const EMPTY = { x: 800, y: 450 }

/** The ids of the items of the open menu, in order. */
async function itemIds(page: Page): Promise<string[]> {
	return menu(page)
		.getByRole('menuitem')
		.evaluateAll((els) =>
			els.map((el) => (el.getAttribute('data-testid') ?? '').replace('context-menu-', '')),
		)
}

test.describe('A right click on an empty place opens the board menu', () => {
	test('A right click on an empty place opens the board menu', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		const at = await rightClick(page, EMPTY)
		await expect(menu(page)).toBeVisible()
		expect(await selectedIds(page)).toEqual([])
		const box = await menu(page).boundingBox()
		expect(Math.abs((box?.x ?? 0) - at.x)).toBeLessThanOrEqual(1)
		expect(Math.abs((box?.y ?? 0) - at.y)).toBeLessThanOrEqual(1)
		expect(await itemIds(page)).toEqual(['paste', 'selectAll', 'fitContent', 'zoomReset'])
		const labels = ['Paste', 'Select all', 'Fit to content', 'Zoom to 100 %']
		const accel = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		const keys = [`${accel}+V`, `${accel}+A`, 'Shift+1', `${accel}+0`]
		for (const [i, id] of ['paste', 'selectAll', 'fitContent', 'zoomReset'].entries()) {
			await expect(item(page, id).locator('[data-part="label"]')).toHaveText(labels[i] ?? '')
			await expect(item(page, id).locator('[data-part="shortcut"]')).toHaveText(keys[i] ?? '')
		}
	})

	test('Select all from the board menu selects the page', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B', 100, 100, 200, 200),
				postIt('P', 400, 100),
				freeText('T', 400, 400, { text: 'Plan' }),
			],
		})
		await rightClick(page, EMPTY)
		await item(page, 'selectAll').click()
		await expect(menu(page)).toHaveCount(0)
		expect((await selectedIds(page)).sort()).toEqual(['B', 'P', 'T'])
	})

	test('Fit to content from the board menu fits the page', async ({ page }) => {
		await seed(page, { shapes: [postIt('A', 100, 100), postIt('Z', 3000, 2000)] })
		const start = await readCamera(page)
		await rightClick(page, EMPTY)
		await item(page, 'fitContent').click()
		await expect(menu(page)).toHaveCount(0)
		await cameraRested(page)
		const fitted = await readCamera(page)
		expect(fitted).not.toEqual(start)
		// The camera the key gives, from the same start.
		await setCamera(page, start)
		await page.keyboard.press('Shift+1')
		await cameraRested(page)
		const byKey = await readCamera(page)
		expect(fitted.x).toBeCloseTo(byKey.x, 3)
		expect(fitted.y).toBeCloseTo(byKey.y, 3)
		expect(fitted.zoom).toBeCloseTo(byKey.zoom, 5)
	})

	test('Zoom to 100 % from the board menu resets the zoom', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await setCamera(page, { x: 0, y: 0, zoom: 2.5 })
		await expect(page.getByTestId('zoom-level')).toHaveText('250 %')
		await rightClick(page, { x: 400, y: 200 })
		await item(page, 'zoomReset').click()
		await expect(menu(page)).toHaveCount(0)
		await expect(page.getByTestId('zoom-level')).toHaveText('100 %')
	})

	test('The board menu works with the keyboard', async ({ page }) => {
		await seed(page, { shapes: [postIt('A', 100, 100), postIt('B', 400, 100)] })
		await rightClick(page, EMPTY)
		await expect(item(page, 'paste')).toBeFocused()
		await page.keyboard.press('ArrowDown')
		await expect(item(page, 'selectAll')).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(menu(page)).toHaveCount(0)
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
	})

	test('A Control press on the background opens no board menu', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		const at = await toScreen(page, EMPTY)
		await page.keyboard.down('Control')
		await page.mouse.click(at.x, at.y)
		await page.keyboard.up('Control')
		// Give a menu the time to open, were it to open.
		await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))))
		await expect(menu(page)).toHaveCount(0)
	})

	test('Escape closes the board menu', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		const before = await steps(page)
		await rightClick(page, EMPTY)
		await expect(menu(page)).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(menu(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
		expect(await steps(page)).toBe(before)
	})
})

test.describe('A command chosen in a menu is the undo step of its shortcut', () => {
	test('Cut from the menu is undone in one step', async ({ page }) => {
		await grantClipboard(page)
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		const before = await steps(page)
		await rightClick(page, { x: 200, y: 200 })
		await item(page, 'cut').click()
		await expect.poll(async () => (await readShapes(page)).length).toBe(0)
		expect(await steps(page)).toBe(before + 1)
		await undo(page)
		expect((await readShapes(page)).map((s) => [s.id, s.x, s.y])).toEqual([['P', 100, 100]])
		await redo(page)
		expect(await readShapes(page)).toEqual([])
	})

	test('Duplicate from the menu is undone in one step', async ({ page }) => {
		await seed(page, { shapes: [bar('K', undefined, 100, 100, 452, 44)] })
		await click(page, { x: 200, y: 120 })
		const before = await steps(page)
		await rightClick(page, { x: 200, y: 120 })
		await item(page, 'duplicate').click()
		await expect.poll(async () => (await readShapes(page)).length).toBe(2)
		expect(await steps(page)).toBe(before + 1)
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['K'])
		await redo(page)
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['crewBar', 'crewBar'])
	})

	test('Paste from the menu is undone in one step', async ({ page }) => {
		await grantClipboard(page)
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await copyShortcut(page)
		await expect.poll(() => copiedKinds(page)).toEqual(['postIt'])
		const before = await steps(page)
		await rightClick(page, EMPTY)
		await item(page, 'paste').click()
		await expect.poll(async () => (await readShapes(page)).length).toBe(2)
		const pasted = (await readShapes(page)).find((s) => s.id !== 'P')
		expect(await steps(page)).toBe(before + 1)
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['P'])
		await redo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['P', pasted?.id])
	})

	test('The view commands of the board menu add no step', async ({ page }) => {
		await make(page, 'postIt', { x: 200, y: 200 })
		await pressEscape(page)
		await expect.poll(async () => (await readShapes(page)).length).toBe(1)
		await undo(page)
		await expect.poll(async () => (await readShapes(page)).length).toBe(0)
		const history = await readHistory(page)
		for (const id of ['selectAll', 'fitContent', 'zoomReset']) {
			// The center of the view: Fit to content moves the camera, the page is empty.
			await rightClick(page, await viewCenter(page))
			await item(page, id).click()
			await expect(menu(page)).toHaveCount(0)
		}
		expect(await readHistory(page)).toEqual(history)
		await redo(page)
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['postIt'])
	})
})

/** Lets the page read and write the system clipboard, as the user's grant does. */
async function grantClipboard(page: Page): Promise<void> {
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
}

/** The text of the system clipboard. */
async function systemClipboard(page: Page): Promise<string> {
	return page.evaluate(() => navigator.clipboard.readText())
}

/** The kinds of the shapes of a copy of this application on the system clipboard, or null. */
async function copiedKinds(page: Page): Promise<string[] | null> {
	const text = await systemClipboard(page)
	try {
		const parsed = JSON.parse(text) as { shapes?: { kind: string }[] }
		return parsed.shapes ? parsed.shapes.map((s) => s.kind) : null
	} catch {
		return null
	}
}

/** Puts a text on the system clipboard, as another application would. */
async function putOnClipboard(page: Page, text: string): Promise<void> {
	await page.evaluate((t) => navigator.clipboard.writeText(t), text)
}

test.describe('The context menu runs the clipboard commands', () => {
	test('Copy from the menu puts the shapes on the clipboard', async ({ page }) => {
		await grantClipboard(page)
		await putOnClipboard(page, 'before')
		await seed(page, { shapes: [bar('K', undefined, 100, 100, 452, 44)] })
		await click(page, { x: 200, y: 120 })
		const before = await steps(page)
		await rightClick(page, { x: 200, y: 120 })
		await item(page, 'copy').click()
		await expect(menu(page)).toHaveCount(0)
		await expect.poll(() => copiedKinds(page)).toEqual(['crewBar'])
		expect(await selectedIds(page)).toEqual(['K'])
		expect(await steps(page)).toBe(before)
	})

	test('Cut from the menu moves the shapes to the clipboard', async ({ page }) => {
		await grantClipboard(page)
		await putOnClipboard(page, 'before')
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		await item(page, 'cut').click()
		await expect(menu(page)).toHaveCount(0)
		await expect.poll(async () => (await readShapes(page)).length).toBe(0)
		expect(await selectedIds(page)).toEqual([])
		expect(await copiedKinds(page)).toEqual(['postIt'])
	})

	test('Duplicate from the menu makes an offset copy', async ({ page }) => {
		await seed(page, { shapes: [bar('K', undefined, 100, 100, 452, 44)] })
		await click(page, { x: 200, y: 120 })
		await rightClick(page, { x: 200, y: 120 })
		await item(page, 'duplicate').click()
		await expect(menu(page)).toHaveCount(0)
		await expect.poll(async () => (await readShapes(page)).length).toBe(2)
		const shapes = await readShapes(page)
		const copy = shapes.find((s) => s.id !== 'K')
		expect(copy?.kind).toBe('crewBar')
		expect([copy?.x, copy?.y, copy?.w, copy?.h]).toEqual([124, 124, 452, 44])
		expect(await selectedIds(page)).toEqual([copy?.id])
	})
})

/** Puts a PNG picture on the system clipboard, as another application would. */
async function putPictureOnClipboard(page: Page, bytes: Buffer): Promise<void> {
	await page.evaluate(async (data) => {
		const blob = new Blob([new Uint8Array(data)], { type: 'image/png' })
		await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
	}, Array.from(bytes))
}

/** The shapes added since a list of shapes was read. */
async function addedSince(page: Page, before: Shape[]): Promise<Shape[]> {
	const ids = new Set(before.map((s) => s.id))
	return (await readShapes(page)).filter((s) => !ids.has(s.id))
}

test.describe('The context menu runs the clipboard commands', () => {
	test('Paste from the menu pastes a copy of this application', async ({ page }) => {
		await grantClipboard(page)
		await seed(page, { shapes: [{ ...postIt('P', 100, 100), fill: '#ffd966' }] })
		await click(page, { x: 200, y: 200 })
		await copyShortcut(page)
		await expect.poll(() => copiedKinds(page)).toEqual(['postIt'])
		await rightClick(page, { x: 200, y: 200 })
		await item(page, 'paste').click()
		await expect(menu(page)).toHaveCount(0)
		await expect.poll(async () => (await readShapes(page)).length).toBe(2)
		const original = (await readShapes(page))[0] as Shape
		const copy = (await readShapes(page)).find((s) => s.id !== 'P')
		expect(copy?.kind).toBe('postIt')
		expect([copy?.w, copy?.h, copy?.fill]).toEqual([original.w, original.h, original.fill])
		expect(await selectedIds(page)).toEqual([copy?.id])
	})

	test('Paste from the menu pastes a text', async ({ page }) => {
		await grantClipboard(page)
		await putOnClipboard(page, 'Plan de la semaine')
		const before = await readShapes(page)
		await rightClick(page, EMPTY)
		await item(page, 'paste').click()
		await expect(menu(page)).toHaveCount(0)
		await expect.poll(async () => (await addedSince(page, before)).length).toBe(1)
		const [pasted] = (await addedSince(page, before)) as [Shape]
		expect(pasted).toMatchObject({ kind: 'text', text: 'Plan de la semaine' })
		expect(await selectedIds(page)).toEqual([pasted.id])
	})

	test('Paste from the menu pastes a picture', async ({ page }) => {
		await grantClipboard(page)
		await putPictureOnClipboard(page, png200x100().buffer)
		await rightClick(page, EMPTY)
		await item(page, 'paste').click()
		await expect(menu(page)).toHaveCount(0)
		await expect.poll(async () => (await readShapes(page)).length).toBe(1)
		const [image] = (await readShapes(page)) as [Shape]
		expect(image).toMatchObject({ kind: 'image', w: 200, h: 100 })
		expect(await selectedIds(page)).toEqual([image.id])
	})

	test('Paste from the menu does nothing with nothing to paste', async ({ page }) => {
		await grantClipboard(page)
		await putOnClipboard(page, '   ')
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		const before = await steps(page)
		await rightClick(page, { x: 200, y: 200 })
		await expect(item(page, 'paste')).toHaveAttribute('aria-disabled', 'false')
		await item(page, 'paste').click()
		await expect(menu(page)).toHaveCount(0)
		// Give the read of the clipboard the time to answer.
		await page.waitForTimeout(300)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['P'])
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await steps(page)).toBe(before)
	})
})

test.describe('Paste from a menu lands at the point of the menu', () => {
	test('Paste from the board menu lands at the right click', async ({ page }) => {
		await grantClipboard(page)
		await seed(page, { shapes: [bar('K', undefined, 100, 100, 452, 44)] })
		await click(page, { x: 200, y: 120 })
		await copyShortcut(page)
		await expect.poll(() => copiedKinds(page)).toEqual(['crewBar'])
		for (const [zoom, at] of [
			[1, { x: 700, y: 420 }],
			[1.5, { x: 520, y: 330 }],
		] as const) {
			await setCamera(page, { x: 0, y: 0, zoom })
			const before = await readShapes(page)
			await rightClick(page, at)
			// The pointer leaves the point of the right click for the menu before the choice.
			const box = await menu(page).boundingBox()
			await page.mouse.move((box?.x ?? 0) + 40, (box?.y ?? 0) + 10)
			await item(page, 'paste').click()
			await expect.poll(async () => (await addedSince(page, before)).length).toBe(1)
			const [pasted] = (await addedSince(page, before)) as [Shape]
			expect(pasted.kind).toBe('crewBar')
			expect(pasted.x + pasted.w / 2).toBeCloseTo(at.x, 2)
			expect(pasted.y + pasted.h / 2).toBeCloseTo(at.y, 2)
		}
	})

	test('Paste from a menu opened by the keyboard lands on the selection', async ({ page }) => {
		await grantClipboard(page)
		await seed(page, { shapes: [bar('K', undefined, 100, 100, 452, 44), postIt('P', 700, 300)] })
		await click(page, { x: 200, y: 120 })
		await copyShortcut(page)
		await expect.poll(() => copiedKinds(page)).toEqual(['crewBar'])
		await click(page, { x: 800, y: 400 })
		expect(await selectedIds(page)).toEqual(['P'])
		const post = await readShape(page, 'P')
		await page.mouse.move(10, 10)
		await page.keyboard.press('Shift+F10')
		const before = await readShapes(page)
		await item(page, 'paste').click()
		await expect.poll(async () => (await addedSince(page, before)).length).toBe(1)
		const [pasted] = (await addedSince(page, before)) as [Shape]
		expect(pasted.x + pasted.w / 2).toBeCloseTo(post.x + post.w / 2, 2)
		expect(pasted.y + pasted.h / 2).toBeCloseTo(post.y + post.h / 2, 2)
	})
})

test.describe('A refused read of the clipboard shows a notice', () => {
	// No grant of the clipboard: headless Chromium refuses the page the read.

	/** The notice, with the keys of the paste shortcut of the system the test runs on. */
	async function notice(page: Page): Promise<string> {
		const keys = (await isMac(page)) ? 'Cmd+V' : 'Ctrl+V'
		return `The browser does not let the page read the clipboard: paste with ${keys}.`
	}

	test('A refused read shows the notice', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		const before = await steps(page)
		await rightClick(page, EMPTY)
		await item(page, 'paste').click()
		await expect(menu(page)).toHaveCount(0)
		await expect.poll(() => fileAlert(page)).toBe(await notice(page))
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['P'])
		expect(await steps(page)).toBe(before)
	})

	test('The notice goes away after a paste', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await rightClick(page, EMPTY)
		await item(page, 'paste').click()
		await expect.poll(() => fileAlert(page)).toBe(await notice(page))
		const before = await readShapes(page)
		await page.mouse.move(400, 400)
		await pasteText(page, 'Plan')
		await expect.poll(async () => (await addedSince(page, before)).length).toBe(1)
		const [pasted] = (await addedSince(page, before)) as [Shape]
		expect(pasted).toMatchObject({ kind: 'text', text: 'Plan' })
		await expect.poll(() => fileAlert(page)).toBeNull()
	})
})
