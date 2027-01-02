import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	addCard,
	armTool,
	bar,
	base,
	buildTtufx,
	buildTtufxV2,
	chooseLanguage,
	click,
	connector,
	copiedText,
	copyShortcut,
	drag,
	drawLasso,
	drawnOrder,
	duplicateShortcut,
	eventLog,
	frame,
	freeText,
	importImages,
	isMac,
	make,
	manifestOf,
	modifier,
	openEditor,
	openFile,
	pasteText,
	png200x100,
	postIt,
	pressEscape,
	pressLegend,
	readHistory,
	readRoute,
	readShape,
	readShapes,
	readTtufx,
	rect,
	saveFile,
	screenBox,
	seed,
	selectAllShortcut,
	selectedIds,
	setCamera,
	switchPage,
	toScreen,
	viewCenter,
	watchClipboard,
} from './helpers'

/** The kinds of the free stack (spec `stacking-order`): every other kind is an unFIX element. */
const FREE = ['postIt', 'text', 'image', 'card', 'legend']

/** The ids of the document in paint order. */
async function order(page: Page): Promise<string[]> {
	return (await readShapes(page)).map((s) => s.id)
}

/** The number of steps undo can take back. */
async function steps(page: Page): Promise<number> {
	return (await readHistory(page)).undo
}

/** An image of the document, with no picture: the order is what these tests read. */
function image(id: string, x: number, y: number, w = 200, h = 200): Shape {
	return { id, kind: 'image', x, y, w, h }
}

/** Four overlapping Post-its A, B, C and D, in that order, with a point that hits each alone. */
const FOUR = [
	postIt('A', 100, 100),
	postIt('B', 130, 130),
	postIt('C', 160, 160),
	postIt('D', 190, 190),
]
const ON = {
	A: { x: 110, y: 110 },
	B: { x: 140, y: 320 },
	C: { x: 170, y: 350 },
	D: { x: 380, y: 380 },
}

/** Selects the shapes at the points: the first click replaces the selection, the others extend it. */
async function select(page: Page, ...points: { x: number; y: number }[]): Promise<void> {
	for (const [i, at] of points.entries()) await click(page, at, { shift: i > 0 })
}

/** A key press that the board receives as a layout types it: the character, the physical key and the modifiers. */
async function dispatchKey(
	page: Page,
	init: { key: string; code: string; altKey?: boolean; shiftKey?: boolean },
): Promise<void> {
	await page.evaluate((i) => {
		window.dispatchEvent(new KeyboardEvent('keydown', { ...i, bubbles: true, cancelable: true }))
	}, init)
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The free elements form one stack above every unFIX element', () => {
	test('The free kinds are drawn above every unFIX element', async ({ page }) => {
		const c = await viewCenter(page)
		const note = await make(page, 'postIt', { x: c.x - 450, y: c.y + 150 })
		await pressEscape(page)
		await make(page, 'text', { x: c.x + 300, y: c.y - 200 })
		await pressEscape(page)
		await pressLegend(page)
		await importImages(page, [png200x100()])
		await addCard(page)
		await make(page, 'baseStronglyAligned', { x: c.x - 450, y: c.y + 150 })
		const crew = await make(page, 'crewBar', { x: c.x - 450, y: c.y + 150 })
		await make(page, 'avatar', { x: c.x - 400, y: c.y + 150 })
		await make(page, 'starMaintenance', { x: c.x - 380, y: c.y + 220 })
		const shapes = await readShapes(page)
		const kinds = shapes.map((s) => s.kind)
		expect(kinds).toHaveLength(9)
		const lastUnfix = kinds.length - 1 - [...kinds].reverse().findIndex((k) => !FREE.includes(k))
		const firstFree = kinds.findIndex((k) => FREE.includes(k))
		expect(lastUnfix).toBeLessThan(firstFree)
		// The free elements keep the order of their creation, the newest on top.
		expect(kinds.slice(4)).toEqual(['postIt', 'text', 'legend', 'image', 'card'])
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(note)).toBeGreaterThan(drawn.indexOf(crew))
		await pressEscape(page)
		await click(page, { x: c.x - 500, y: c.y + 150 })
		expect(await selectedIds(page)).toEqual([note])
	})

	test('A new free element goes on top of the free stack whatever its kind', async ({ page }) => {
		const c = await viewCenter(page)
		await make(page, 'text', c)
		await pressEscape(page)
		await make(page, 'postIt', c)
		await pressEscape(page)
		await importImages(page, [png200x100()])
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['text', 'postIt', 'image'])
		const image = (await readShapes(page))[2]?.id
		await pressEscape(page)
		await click(page, c)
		expect(await selectedIds(page)).toEqual([image])
	})

	test('A free element stays above unFIX elements created later', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [postIt('P', c.x - 100, c.y - 100)] })
		const crew = await make(page, 'crewPlatform', c)
		const ids = await order(page)
		expect(ids.indexOf(crew)).toBeLessThan(ids.indexOf('P'))
		await pressEscape(page)
		await click(page, c)
		expect(await selectedIds(page)).toEqual(['P'])
	})
})

test.describe('Copies of free elements go on top of the free stack in their order', () => {
	test('Duplicated free elements go on top in their order', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('A', 100, 100),
				freeText('B', 400, 100, { text: 'Plan' }),
				postIt('C', 700, 100),
			],
		})
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 450, y: 110 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
		await duplicateShortcut(page)
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(5)
		const [copyA, copyB] = shapes.slice(3)
		expect(shapes[2]?.id).toBe('C')
		expect(copyA?.kind).toBe('postIt')
		expect(copyA?.x).toBe(124)
		expect(copyB?.kind).toBe('text')
		expect(copyB?.x).toBe(424)
	})
})

test.describe('Bring to front and send to back move the selection to an end of the free stack', () => {
	test('Bring to front puts the selected free elements on top', async ({ page }) => {
		await seed(page, { shapes: FOUR })
		await select(page, ON.A, ON.C)
		await page.keyboard.press(']')
		expect(await order(page)).toEqual(['B', 'D', 'A', 'C'])
		expect(await drawnOrder(page)).toEqual(['B', 'D', 'A', 'C'])
	})

	test('Send to back puts the selected free elements at the bottom of the free stack', async ({
		page,
	}) => {
		await seed(page, { shapes: [bar('K', undefined, 100, 600, 452, 44), ...FOUR] })
		await select(page, ON.B, ON.D)
		await page.keyboard.press('[')
		expect(await order(page)).toEqual(['K', 'B', 'D', 'A', 'C'])
	})

	test('Bring to front on the topmost free element changes nothing', async ({ page }) => {
		await seed(page, { shapes: FOUR })
		await select(page, ON.D)
		const before = await steps(page)
		await page.keyboard.press(']')
		expect(await order(page)).toEqual(['A', 'B', 'C', 'D'])
		expect(await steps(page)).toBe(before)
		// Not the topmost one: it moves, and that is one step.
		await select(page, ON.C)
		await page.keyboard.press(']')
		expect(await order(page)).toEqual(['A', 'B', 'D', 'C'])
		expect(await steps(page)).toBe(before + 1)
	})
})

test.describe('Bring forward and send backward pass the next overlapping free element', () => {
	test('Bring forward passes the next free element that overlaps', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('A', 100, 100), postIt('B', 500, 100), postIt('C', 150, 150)],
		})
		await select(page, { x: 110, y: 110 })
		await page.keyboard.press('Alt+BracketRight')
		expect(await order(page)).toEqual(['B', 'C', 'A'])
	})

	test('Bring forward with nothing overlapping above changes nothing', async ({ page }) => {
		await seed(page, { shapes: [postIt('A', 100, 100), postIt('B', 500, 100)] })
		await select(page, { x: 110, y: 110 })
		const before = await steps(page)
		await page.keyboard.press('Alt+BracketRight')
		expect(await order(page)).toEqual(['A', 'B'])
		expect(await steps(page)).toBe(before)
		// Bring to front does not look at the overlap.
		await page.keyboard.press(']')
		expect(await order(page)).toEqual(['B', 'A'])
	})

	test('Send backward passes the next free element that overlaps', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('A', 150, 150), postIt('B', 500, 100), postIt('C', 100, 100)],
		})
		await select(page, { x: 110, y: 110 })
		await page.keyboard.press('Alt+BracketLeft')
		expect(await order(page)).toEqual(['C', 'A', 'B'])
	})

	test('Send backward never goes below an unFIX element', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('K', undefined, 100, 100, 452, 44),
				postIt('A', 100, 100),
				postIt('B', 150, 150),
			],
		})
		await select(page, { x: 110, y: 140 })
		expect(await selectedIds(page)).toEqual(['A'])
		const before = await steps(page)
		await page.keyboard.press('Alt+BracketLeft')
		expect(await order(page)).toEqual(['K', 'A', 'B'])
		expect(await steps(page)).toBe(before)
		// B passes A and stops above the Crew bar.
		await select(page, { x: 340, y: 340 })
		await page.keyboard.press('Alt+BracketLeft')
		expect(await order(page)).toEqual(['K', 'B', 'A'])
	})

	test('Bring forward keeps the order of a multi-selection', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('A', 100, 100),
				postIt('B', 160, 100),
				postIt('C', 130, 150),
				postIt('D', 600, 100),
			],
		})
		await select(page, { x: 105, y: 105 }, { x: 355, y: 105 })
		await page.keyboard.press('Alt+BracketRight')
		expect(await order(page)).toEqual(['C', 'A', 'B', 'D'])
	})

	test('Send backward keeps the order of a multi-selection', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('A', 600, 100),
				postIt('B', 130, 150),
				postIt('C', 100, 100),
				postIt('D', 160, 100),
			],
		})
		await select(page, { x: 105, y: 105 }, { x: 355, y: 105 })
		await page.keyboard.press('Alt+BracketLeft')
		expect(await order(page)).toEqual(['A', 'C', 'D', 'B'])
	})

	test('A rotated Post-it overlaps by its drawn outline', async ({ page }) => {
		// A turned by 45 degrees about its centre (300, 300): its origin is its turned top left
		// corner. B lies right of the unturned box of A (x <= 400) and within its turned corner.
		await seed(page, {
			shapes: [
				{ ...postIt('A', 300, 300 - 100 * Math.SQRT2), angle: 45 },
				freeText('B', 405, 290, { w: 60 }),
			],
		})
		await select(page, { x: 300, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.press('Alt+BracketRight')
		expect(await order(page)).toEqual(['B', 'A'])
	})
})

test.describe('The commands act on the free elements of the selection only', () => {
	test('A mixed selection reorders its free elements only', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('V', undefined, 100, 500, 452, 44),
				{ id: 'L', kind: 'crewPlatform', x: 100, y: 600, w: 452, h: 44 },
				postIt('A', 100, 100),
				postIt('B', 130, 130),
			],
		})
		await select(page, { x: 500, y: 520 }, { x: 320, y: 320 })
		expect((await selectedIds(page)).sort()).toEqual(['B', 'V'])
		await page.keyboard.press('[')
		expect(await order(page)).toEqual(['V', 'L', 'B', 'A'])
		expect((await selectedIds(page)).sort()).toEqual(['B', 'V'])
	})

	test('An unFIX element cannot be reordered', async ({ page }) => {
		await seed(page, {
			shapes: [bar('K', undefined, 100, 100, 452, 44), bar('L', undefined, 120, 120, 452, 44)],
		})
		await select(page, { x: 110, y: 110 })
		expect(await selectedIds(page)).toEqual(['K'])
		const before = await steps(page)
		for (const key of [']', 'Alt+BracketRight', 'Alt+BracketLeft', '[']) {
			await page.keyboard.press(key)
		}
		expect(await order(page)).toEqual(['K', 'L'])
		expect(await steps(page)).toBe(before)
	})

	test('A selected group reorders its free elements', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...bar('K', undefined, 100, 400, 452, 44), group: 'g' },
				{ ...postIt('P', 100, 100), group: 'g' },
				freeText('T', 150, 150, { text: 'Plan' }),
			],
			groups: [{ id: 'g' }],
		})
		await select(page, { x: 110, y: 110 })
		expect((await selectedIds(page)).sort()).toEqual(['K', 'P'])
		await page.keyboard.press(']')
		expect(await order(page)).toEqual(['K', 'T', 'P'])
	})
})

test.describe('The four commands have keyboard shortcuts', () => {
	/** A Post-it P under an image I that overlaps it, with a point on each alone. */
	const UNDER = { shapes: [postIt('P', 100, 100), image('I', 150, 150)] }
	const ON_P = { x: 110, y: 110 }
	const ON_I = { x: 330, y: 330 }

	test('The right bracket brings to front', async ({ page }) => {
		await seed(page, UNDER)
		await select(page, ON_P)
		await page.keyboard.press(']')
		expect(await order(page)).toEqual(['I', 'P'])
	})

	test('The left bracket sends to back', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100), image('I', 150, 150)] })
		await select(page, ON_I)
		await page.keyboard.press('[')
		expect(await order(page)).toEqual(['I', 'P'])
	})

	test('Alt and the right bracket bring forward', async ({ page }) => {
		await seed(page, { shapes: FOUR.slice(0, 3) })
		await select(page, ON.A)
		await page.keyboard.press('Alt+BracketRight')
		expect(await order(page)).toEqual(['B', 'A', 'C'])
	})

	test('Alt and the left bracket send backward', async ({ page }) => {
		await seed(page, { shapes: FOUR.slice(0, 3) })
		await select(page, ON.C)
		await page.keyboard.press('Alt+BracketLeft')
		expect(await order(page)).toEqual(['A', 'C', 'B'])
	})

	test('A bracket typed with modifiers on another layout reaches its command', async ({ page }) => {
		await seed(page, { shapes: [image('I', 150, 150), postIt('P', 100, 100)] })
		await select(page, ON_P)
		await dispatchKey(page, { key: '[', code: 'Digit5', altKey: true, shiftKey: true })
		expect(await order(page)).toEqual(['P', 'I'])
	})

	test('Alt on the physical bracket key steps whatever it types', async ({ page }) => {
		await seed(page, { shapes: FOUR.slice(0, 3) })
		await select(page, ON.A)
		await dispatchKey(page, { key: '‘', code: 'BracketRight', altKey: true })
		expect(await order(page)).toEqual(['B', 'A', 'C'])
	})

	test('A bracket typed in a text stays in the text', async ({ page }) => {
		await seed(page, UNDER)
		await select(page, ON_P)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan]')
		await pressEscape(page)
		// The text format escapes the bracket; the drawn text shows it as typed.
		expect((await readShape(page, 'P')).text ?? '').toContain('Plan\\]')
		await expect(page.getByTestId('shape-P')).toContainText('Plan]')
		expect(await order(page)).toEqual(['P', 'I'])
		expect((await eventLog(page)).some((i) => i.type === 'arrange')).toBe(false)
	})

	test('The accelerator with a bracket runs no stacking command', async ({ page }) => {
		await seed(page, UNDER)
		await select(page, ON_P)
		await page.keyboard.press(`${await modifier(page)}+BracketRight`)
		expect(await order(page)).toEqual(['P', 'I'])
		// Without the accelerator the key brings it to the front.
		await page.keyboard.press(']')
		expect(await order(page)).toEqual(['I', 'P'])
	})
})

test.describe('Copies of free elements go on top of the free stack in their order', () => {
	test('Pasted free elements go on top in their order', async ({ page }) => {
		// A pasted image needs its picture in the session: it is imported, not seeded.
		const c = await viewCenter(page)
		await importImages(page, [png200x100()])
		const a = (await readShapes(page))[0]?.id ?? ''
		const b = await make(page, 'postIt', { x: c.x + 300, y: c.y })
		await pressEscape(page)
		const t = await make(page, 'text', { x: c.x, y: c.y + 250 })
		await pressEscape(page)
		expect(await order(page)).toEqual([a, b, t])
		await select(page, c)
		await page.keyboard.press(']')
		expect(await order(page)).toEqual([b, t, a])
		await select(page, c, { x: c.x + 300, y: c.y })
		await watchClipboard(page)
		await copyShortcut(page)
		const copied = await copiedText(page)
		expect(copied).not.toBeNull()
		await pasteText(page, copied ?? '')
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(5)
		expect(shapes[2]?.id).toBe(a)
		expect(shapes.slice(3).map((s) => s.kind)).toEqual(['postIt', 'image'])
	})
})

// ------------------------------------------------------------------------- the context menu

const menu = (page: Page) => page.getByTestId('context-menu')
const item = (page: Page, id: string) => page.getByTestId(`context-menu-${id}`)
const ITEMS = ['bringToFront', 'bringForward', 'sendBackward', 'sendToBack']

/** The entries of the open menu in order: the id of each item, `|` for a separator. */
async function entries(page: Page): Promise<string[]> {
	return menu(page)
		.locator('[role="menuitem"], [role="separator"]')
		.evaluateAll((els) =>
			els.map((el) =>
				el.getAttribute('role') === 'separator'
					? '|'
					: (el.getAttribute('data-testid') ?? '').replace('context-menu-', ''),
			),
		)
}

/** A right click at a document point; returns the client point it pressed. */
async function rightClick(
	page: Page,
	at: { x: number; y: number },
): Promise<{ x: number; y: number }> {
	const s = await toScreen(page, at)
	await page.mouse.click(s.x, s.y, { button: 'right' })
	return s
}

/** The disabled state of the four items, in order. */
async function disabled(page: Page): Promise<(string | null)[]> {
	return Promise.all(ITEMS.map((id) => item(page, id).getAttribute('aria-disabled')))
}

test.describe('The selection has a context menu with the four commands', () => {
	/** A Post-it P under an image I that overlaps it, with a point on each alone. */
	const UNDER = { shapes: [postIt('P', 100, 100), image('I', 150, 150)] }
	const ON_P = { x: 110, y: 110 }

	test('A right click on the selection opens the menu', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		const at = await rightClick(page, { x: 200, y: 200 })
		await expect(menu(page)).toBeVisible()
		const box = await menu(page).boundingBox()
		expect(Math.abs((box?.x ?? 0) - at.x)).toBeLessThanOrEqual(1)
		expect(Math.abs((box?.y ?? 0) - at.y)).toBeLessThanOrEqual(1)
		// Three sections set apart by two separators (change `board-context-menu`).
		expect(await entries(page)).toEqual([
			'cut',
			'copy',
			'paste',
			'duplicate',
			'|',
			...ITEMS,
			'lock',
			'|',
			'delete',
		])
		await expect(menu(page).getByRole('menuitem')).toHaveCount(10)
		const firsts = ['Cut', 'Copy', 'Paste', 'Duplicate']
		for (const [i, id] of ['cut', 'copy', 'paste', 'duplicate'].entries())
			await expect(item(page, id).locator('[data-part="label"]')).toHaveText(firsts[i] ?? '')
		const labels = ['Bring to front', 'Bring forward', 'Send backward', 'Send to back']
		const keys = [']', 'Alt+]', 'Alt+[', '[']
		for (const [i, id] of ITEMS.entries()) {
			await expect(item(page, id)).toContainText(labels[i] ?? '')
			await expect(item(page, id).locator('[data-part="shortcut"]')).toHaveText(keys[i] ?? '')
		}
		// After the four stacking items, the lock command of `shape-lock`, with the accelerator.
		await expect(item(page, 'lock')).toContainText('Lock')
		const accel = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		await expect(item(page, 'lock').locator('[data-part="shortcut"]')).toHaveText(
			`Shift+${accel}+L`,
		)
		await expect(item(page, 'delete').locator('[data-part="label"]')).toHaveText('Delete')
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('The clipboard items show their shortcuts', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		const accel = (await isMac(page)) ? 'Cmd' : 'Ctrl'
		const keys: Record<string, string> = {
			cut: `${accel}+X`,
			copy: `${accel}+C`,
			paste: `${accel}+V`,
			duplicate: `${accel}+D`,
			delete: 'Delete, Backspace',
		}
		for (const [id, shortcut] of Object.entries(keys))
			await expect(item(page, id).locator('[data-part="shortcut"]')).toHaveText(shortcut)
	})

	test('The lock item reads Unlock on a locked selection', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100), locked: true }] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		// The ninth item, after Send to back (change `board-context-menu`).
		await expect(menu(page).getByRole('menuitem').nth(8)).toContainText('Unlock')
		await expect(menu(page).getByRole('menuitem').nth(8)).toHaveAttribute(
			'data-testid',
			'context-menu-lock',
		)
		await item(page, 'lock').click()
		await expect.poll(async () => (await readShape(page, 'P')).locked === true).toBe(false)
		await expect(menu(page)).toHaveCount(0)
	})

	test('A right click on an unselected shape selects it and opens the menu', async ({ page }) => {
		await seed(page, { shapes: [postIt('A', 100, 100), freeText('B', 500, 100, { text: 'Plan' })] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 520, y: 110 })
		expect(await selectedIds(page)).toEqual(['B'])
		await expect(menu(page)).toBeVisible()
	})

	test('A right click inside a multi-selection keeps it', async ({ page }) => {
		await seed(page, { shapes: [postIt('A', 100, 100), postIt('B', 500, 100)] })
		await select(page, { x: 200, y: 200 }, { x: 600, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
		await expect(menu(page)).toBeVisible()
	})

	test('A right click on an empty place opens no menu', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		// The Hand tool takes the right click (change `board-context-menu`: with the Hand off, the
		// same right click opens the board menu).
		await page.getByTestId('hand-tool').click()
		await expect(page.getByTestId('hand-tool')).toHaveAttribute('aria-pressed', 'true')
		await rightClick(page, { x: 700, y: 500 })
		await expect(menu(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('Shift and F10 open the menu over the selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Shift+F10')
		await expect(menu(page)).toBeVisible()
		const box = await menu(page).boundingBox()
		const shape = await screenBox(page, 'P')
		expect(box?.x ?? 0).toBeGreaterThanOrEqual(shape.x)
		expect(box?.x ?? 0).toBeLessThanOrEqual(shape.x + shape.w)
		expect(box?.y ?? 0).toBeGreaterThanOrEqual(shape.y)
		expect(box?.y ?? 0).toBeLessThanOrEqual(shape.y + shape.h)
		await expect(item(page, 'cut')).toBeFocused()
		await expect(menu(page)).toHaveCount(1)
	})

	test('The Menu key opens the menu', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('ContextMenu')
		await expect(menu(page)).toBeVisible()
		await expect(item(page, 'cut')).toBeFocused()
	})

	test('The keyboard opens no menu without a selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await page.keyboard.press('Shift+F10')
		await expect(menu(page)).toHaveCount(0)
	})

	test('Choosing an item runs its command and closes the menu', async ({ page }) => {
		await seed(page, UNDER)
		await rightClick(page, ON_P)
		await item(page, 'bringToFront').click()
		expect(await order(page)).toEqual(['I', 'P'])
		await expect(menu(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('The context menu works with the keyboard', async ({ page }) => {
		await seed(page, UNDER)
		await click(page, ON_P)
		await page.keyboard.press('Shift+F10')
		await expect(item(page, 'cut')).toBeFocused()
		for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown')
		await expect(item(page, 'bringForward')).toBeFocused()
		await page.keyboard.press('Enter')
		expect(await order(page)).toEqual(['I', 'P'])
		await expect(menu(page)).toHaveCount(0)
	})

	test('The arrows skip the separators', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Shift+F10')
		await expect(item(page, 'cut')).toBeFocused()
		await page.keyboard.press('ArrowUp')
		await expect(item(page, 'delete')).toBeFocused()
		await page.keyboard.press('ArrowUp')
		await expect(item(page, 'lock')).toBeFocused()
	})

	test('Escape closes the context menu', async ({ page }) => {
		await seed(page, UNDER)
		await rightClick(page, ON_P)
		await expect(menu(page)).toBeVisible()
		const before = await steps(page)
		await pressEscape(page)
		await expect(menu(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await order(page)).toEqual(['P', 'I'])
		expect(await steps(page)).toBe(before)
	})

	test('A press outside closes the context menu', async ({ page }) => {
		await seed(page, UNDER)
		await rightClick(page, ON_P)
		await expect(menu(page)).toBeVisible()
		const before = await steps(page)
		await click(page, { x: 800, y: 500 })
		await expect(menu(page)).toHaveCount(0)
		expect(await order(page)).toEqual(['P', 'I'])
		expect(await steps(page)).toBe(before)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('The context menu stays inside the window', async ({ page }) => {
		const c = await viewCenter(page)
		const board = await page.getByTestId('board').boundingBox()
		const right = c.x + (board?.width ?? 0) / 2
		const bottom = c.y + (board?.height ?? 0) / 2
		// The zoom controls take the last 54 pixels of the bottom right corner: the press is just
		// above them, closer to the bottom than the height of the menu.
		await seed(page, { shapes: [postIt('P', right - 210, bottom - 260)] })
		await rightClick(page, { x: right - 20, y: bottom - 70 })
		await expect(menu(page)).toBeVisible()
		const box = await menu(page).boundingBox()
		const viewport = page.viewportSize()
		expect(box?.x ?? -1).toBeGreaterThanOrEqual(0)
		expect(box?.y ?? -1).toBeGreaterThanOrEqual(0)
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport?.width ?? 0)
		expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(viewport?.height ?? 0)
	})

	test('Delete from the menu deletes the selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('A', 100, 100), postIt('B', 500, 100)] })
		await select(page, { x: 200, y: 200 }, { x: 600, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		await item(page, 'delete').click()
		await expect(menu(page)).toHaveCount(0)
		expect(await readShapes(page)).toEqual([])
		expect(await selectedIds(page)).toEqual([])
	})

	test('A Control press draws a lasso and opens no menu', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 300)] })
		await drawLasso(page, [
			{ x: 380, y: 280 },
			{ x: 380, y: 520 },
			{ x: 620, y: 520 },
			{ x: 620, y: 280 },
		])
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(menu(page)).toHaveCount(0)
	})
})

test.describe('An item of the context menu is disabled when it would do nothing', () => {
	test('Every item is disabled for a selection with no free element', async ({ page }) => {
		await seed(page, { shapes: [bar('K', undefined, 100, 100, 452, 44)] })
		await rightClick(page, { x: 200, y: 120 })
		await expect(menu(page)).toBeVisible()
		expect(await disabled(page)).toEqual(['true', 'true', 'true', 'true'])
		// Only the four stacking items: the others follow their own rules (`board-context-menu`).
		for (const id of ['cut', 'copy', 'duplicate', 'lock', 'delete'])
			await expect(item(page, id)).toHaveAttribute('aria-disabled', 'false')
	})

	test('The items that would do nothing are disabled on the topmost free element', async ({
		page,
	}) => {
		await seed(page, { shapes: [postIt('A', 100, 100), postIt('B', 150, 150)] })
		await rightClick(page, { x: 330, y: 330 })
		expect(await selectedIds(page)).toEqual(['B'])
		expect(await disabled(page)).toEqual(['true', 'true', 'false', 'false'])
	})

	test('The step items are disabled when nothing overlaps', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('A', 100, 100), postIt('B', 350, 100), postIt('C', 600, 100)],
		})
		await rightClick(page, { x: 450, y: 200 })
		expect(await selectedIds(page)).toEqual(['B'])
		expect(await disabled(page)).toEqual(['false', 'true', 'true', 'false'])
	})

	test('A disabled item does nothing', async ({ page }) => {
		await seed(page, {
			shapes: [bar('K', undefined, 100, 100, 452, 44), bar('L', undefined, 120, 120, 452, 44)],
		})
		await rightClick(page, { x: 110, y: 110 })
		const before = await steps(page)
		// Playwright waits for an aria-disabled element to be enabled: the press is forced, as the
		// user's press is not refused.
		await item(page, 'bringToFront').click({ force: true })
		await expect(menu(page)).toBeVisible()
		expect(await order(page)).toEqual(['K', 'L'])
		expect(await steps(page)).toBe(before)
	})
})

test.describe('The context menu follows the language of the document', () => {
	test('The context menu is labelled in French', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		const labels = ['Mettre au premier plan', 'Avancer', 'Reculer', "Mettre à l'arrière-plan"]
		const keys = [']', 'Alt+]', 'Alt+[', '[']
		for (const [i, id] of ITEMS.entries()) {
			await expect(item(page, id).locator('[data-part="label"]')).toHaveText(labels[i] ?? '')
			await expect(item(page, id).locator('[data-part="shortcut"]')).toHaveText(keys[i] ?? '')
		}
	})

	test('The context menu is labelled in English', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		const labels = ['Bring to front', 'Bring forward', 'Send backward', 'Send to back']
		for (const [i, id] of ITEMS.entries()) {
			await expect(item(page, id).locator('[data-part="label"]')).toHaveText(labels[i] ?? '')
		}
	})
})

// ------------------------------------------------------------------------------- the file

/** A file written before the free stack: format version 1, no `stack` field. */
function olderFile(shapes: Shape[]): Uint8Array {
	return buildTtufx({ document: { shapes } })
}

/** The four overlapping shapes of an older file, in the order of the old ranks. */
const OLD_RANKS: Shape[] = [
	bar('K', undefined, 100, 150, 452, 44),
	image('I', 120, 120),
	postIt('P', 140, 140),
	freeText('T', 160, 160, { text: 'Plan' }),
]

test.describe('The order of the free stack travels in the file', () => {
	test('Save and open keep the order of the free stack', async ({ page }) => {
		await seed(page, { shapes: [image('I', 150, 150), postIt('P', 100, 100)] })
		await select(page, { x: 110, y: 110 })
		await page.keyboard.press('[')
		expect(await order(page)).toEqual(['P', 'I'])
		const saved = await saveFile(page)
		const written = readTtufx(saved.bytes).document.shapes.map((s) => s.id)
		expect(written).toEqual(['P', 'I'])
		const opened = await openFile(page, saved.bytes)
		expect(await order(opened)).toEqual(['P', 'I'])
	})

	test('Every save writes the stack field', async ({ page }) => {
		await seed(page, { shapes: [bar('K', undefined, 100, 100, 452, 44)] })
		const saved = await saveFile(page)
		const content = readTtufx(saved.bytes)
		expect((content.document as unknown as Record<string, unknown>).stack).toBe(1)
		expect(content.manifest.formatVersion).toBe(2)
	})

	test('A free element written before an unFIX element opens above it', async ({ page }) => {
		const file = buildTtufxV2(
			[
				{
					id: 'page-0',
					name: 'Page 1',
					shapes: [postIt('P', 100, 100), bar('K', undefined, 100, 150, 452, 44)],
				},
			],
			{ stack: 1 },
		)
		const opened = await openFile(page, file)
		expect(await order(opened)).toEqual(['K', 'P'])
		await click(opened, { x: 200, y: 170 })
		expect(await selectedIds(opened)).toEqual(['P'])
	})
})

test.describe('An older document opens drawn the same', () => {
	test('An older file opens drawn as before', async ({ page }) => {
		const opened = await openFile(page, olderFile(OLD_RANKS))
		expect(await order(opened)).toEqual(['K', 'I', 'P', 'T'])
		await click(opened, { x: 200, y: 170 })
		expect(await selectedIds(opened)).toEqual(['T'])
		const note = await make(opened, 'postIt', { x: 800, y: 500 })
		expect((await order(opened)).at(-1)).toBe(note)
	})

	test('An older file whose order breaks the old ranks is drawn by the old ranks', async ({
		page,
	}) => {
		const file = olderFile([
			bar('K', undefined, 100, 100, 452, 44),
			freeText('T', 100, 200, { text: 'Plan' }),
			postIt('P', 100, 300),
			{ id: 'C', kind: 'card', x: 400, y: 300, w: 200, h: 214 },
			image('I', 700, 300),
		])
		const opened = await openFile(page, file)
		expect(await order(opened)).toEqual(['K', 'C', 'I', 'P', 'T'])
	})

	test('A file of this version is not normalised again', async ({ page }) => {
		const shapes = [
			freeText('T', 100, 200, { text: 'Plan' }),
			postIt('P', 100, 300),
			image('I', 400, 300),
		]
		const file = buildTtufxV2([{ id: 'page-0', name: 'Page 1', shapes }], { stack: 1 })
		const opened = await openFile(page, file)
		expect(await order(opened)).toEqual(['T', 'P', 'I'])
	})

	test('A stack field of an unknown value keeps the order', async ({ page }) => {
		const shapes = [freeText('T', 100, 200, { text: 'Plan' }), image('I', 400, 300)]
		const file = buildTtufxV2([{ id: 'page-0', name: 'Page 1', shapes }], { stack: 'later' })
		const opened = await openFile(page, file)
		expect(await order(opened)).toEqual(['T', 'I'])
	})

	test('Every page of an older file is normalised', async ({ page }) => {
		const file = buildTtufxV2([
			{ id: 'page-0', name: 'Page 1', shapes: [] },
			{
				id: 'p2',
				name: 'Second',
				shapes: [freeText('T', 100, 200, { text: 'Plan' }), postIt('P', 100, 300)],
			},
		])
		const opened = await openFile(page, file)
		await switchPage(opened, 'p2')
		expect(await order(opened)).toEqual(['P', 'T'])
	})

	test('Opening an older file adds no step and leaves it unmodified', async ({ page }) => {
		const file = buildTtufx({
			manifest: manifestOf(),
			document: { shapes: [freeText('T', 100, 200, { text: 'Plan' }), postIt('P', 100, 300)] },
		})
		const opened = await openFile(page, file)
		expect(await order(opened)).toEqual(['P', 'T'])
		expect((await readHistory(opened)).undo).toBe(0)
		expect(await opened.title()).not.toContain('•')
		const saved = await saveFile(opened)
		const content = readTtufx(saved.bytes)
		expect(content.document.shapes.map((s) => s.id)).toEqual(['P', 'T'])
		expect((content.document as unknown as Record<string, unknown>).stack).toBe(1)
	})
})

test.describe('The free elements form one stack above every unFIX element', () => {
	test('A free shape shares the free stack', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 200, 200, 452, 44)] })
		await armTool(page, 'shapeRect')
		await drag(page, { x: 300, y: 180 }, { x: 460, y: 280 })
		const rect = (await readShapes(page)).find((s) => s.kind === 'shapeRect')
		if (!rect) throw new Error('no rectangle was drawn')
		await armTool(page, 'postIt')
		await click(page, { x: 600, y: 300 })
		await pressEscape(page)
		const note = (await readShapes(page)).find((s) => s.kind === 'postIt')
		await click(page, { x: 1000, y: 650 })
		await click(page, { x: 310, y: 270 })
		expect(await selectedIds(page)).toEqual([rect.id])
		await page.keyboard.press(']')
		expect(await order(page)).toEqual(['C', note?.id, rect.id])
	})
})

test.describe('The free elements form one stack above every unFIX element', () => {
	test('A connector shares the free stack', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				bar('C1', undefined, 100, 100, 200, 44),
				bar('C2', undefined, 600, 100, 200, 44),
				connector('k', { shape: 'C1', anchor: 'right' }, { shape: 'C2', anchor: 'left' }),
				postIt('P', 380, 60, 100, 100),
			],
			settings: { nonOverlap: false, guides: false },
		} as Parameters<typeof seed>[1])
		const third = await make(page, 'crewBar', { x: 350, y: 122 })
		const order = (await readShapes(page)).map((s) => s.id)
		const at = (id: string) => order.indexOf(id)
		for (const id of ['C1', 'C2', third]) expect(at('k'), id).toBeGreaterThan(at(id))
		expect(at('k')).toBeLessThan(at('P'))
		// The line where it crosses the third bar, away from the Post-it.
		await click(page, { x: 330, y: 122 })
		expect(await selectedIds(page)).toEqual(['k'])
	})
})

test.describe('A connector takes its place in the free stack by its line', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	const ids = async (page: import('@playwright/test').Page) =>
		(await readShapes(page)).map((s) => s.id)

	test('A connector is brought to the front over a Post-it it crosses', async ({ page }) => {
		await seed(page, {
			shapes: [connector('k', { x: 100, y: 300 }, { x: 700, y: 300 }), postIt('P', 300, 200)],
		})
		await click(page, { x: 150, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.keyboard.press(']')
		expect(await ids(page)).toEqual(['P', 'k'])
		// A click on the line inside the Post-it selects the connector.
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
	})

	test('Bring forward passes the free element the line crosses', async ({ page }) => {
		await seed(page, {
			shapes: [
				connector('A', { x: 100, y: 100 }, { x: 500, y: 500 }),
				postIt('B', 150, 250, 100, 100),
				postIt('C', 450, 250, 100, 100),
			],
		})
		await click(page, { x: 300, y: 100 })
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.press('Alt+BracketRight')
		expect(await ids(page)).toEqual(['B', 'C', 'A'])
	})

	test('A connector keeps its place when its route changes', async ({ page }) => {
		await seed(page, {
			shapes: [
				rect('R', 100, 100),
				connector('k', { shape: 'R', anchor: 'right' }, { x: 600, y: 400 }),
				postIt('P', 800, 100),
			],
			settings: { nonOverlap: false, guides: false },
		} as Parameters<typeof seed>[1])
		const route = await readRoute(page, 'k')
		await drag(page, { x: 180, y: 150 }, { x: 180, y: 250 })
		expect(await readRoute(page, 'k')).not.toEqual(route)
		expect(await ids(page)).toEqual(['R', 'k', 'P'])
	})
})

test.describe('The free elements form one stack above every unFIX element', () => {
	test('A frame stays behind every unFIX element', async ({ page }) => {
		await seed(page, { shapes: [base('B', 100, 100), bar('K', undefined, 120, 180, 160, 44)] })
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await armTool(page, 'frame')
		await click(page, { x: 200, y: 200 })
		const kinds = (await readShapes(page)).map((s) => s.kind)
		expect(kinds[0]).toBe('frame')
		expect(kinds).toHaveLength(3)
	})

	test('The stacking commands leave a frame in place', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 300, 300)],
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await selectAllShortcut(page)
		for (const key of [']', 'Alt+BracketRight', 'Alt+BracketLeft', '[']) {
			await page.keyboard.press(key)
			expect((await readShapes(page))[0]?.id, key).toBe('F')
		}
	})
})
