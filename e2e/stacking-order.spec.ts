import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
import {
	addCard,
	bar,
	click,
	copiedText,
	copyShortcut,
	drawnOrder,
	duplicateShortcut,
	eventLog,
	freeText,
	importImages,
	make,
	modifier,
	openEditor,
	pasteText,
	png200x100,
	postIt,
	pressEscape,
	pressLegend,
	readHistory,
	readShape,
	readShapes,
	seed,
	selectedIds,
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
