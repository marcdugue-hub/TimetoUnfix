import { expect, test } from '@playwright/test'
import {
	armTool,
	click,
	drag,
	editingId,
	fontSizeOf,
	openEditor,
	postIt,
	readDocument,
	readShapes,
	screenBox,
	seed,
	selectedIds,
	setCamera,
	textBox,
	toScreen,
	turf,
	words,
} from './helpers'

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Entering the edit mode', () => {
	test('Enter does nothing with two shapes selected', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100), postIt('Q', 400, 100)] })
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 500, y: 200 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'Q'])
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBeNull()
		expect(await selectedIds(page)).toEqual(['P', 'Q'])
	})

	test('Two slow clicks are not a double click', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await page.waitForTimeout(600)
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await editingId(page)).toBeNull()
	})

	test('A double click on a Turf does nothing', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 100, 100, 300, 120)] })
		const at = await toScreen(page, { x: 250, y: 160 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await selectedIds(page)).toEqual(['T'])
		expect(await editingId(page)).toBeNull()
	})
})

test.describe('The text is fitted to the post-it', () => {
	test('An empty post-it uses the largest size', async ({ page }) => {
		await armTool(page, 'postIt')
		await click(page, { x: 400, y: 300 })
		const created = (await readShapes(page))[0]
		expect(await fontSizeOf(page, created?.id ?? '')).toBe(72)
	})

	test('The font size does not depend on the zoom', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, words(20))] })
		const before = await fontSizeOf(page, 'P')
		expect(before).toBeGreaterThanOrEqual(8)
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		expect(await fontSizeOf(page, 'P')).toBe(before)
		await setCamera(page, { x: 0, y: 0, zoom: 0.5 })
		expect(await fontSizeOf(page, 'P')).toBe(before)
	})

	test('The font size is not in the document', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Bonjour')] })
		const shape = (await readDocument(page)).shapes[0]
		expect(Object.keys(shape ?? {})).toEqual(expect.arrayContaining(['h', 'text', 'w', 'x', 'y']))
		expect(Object.keys(shape ?? {}).filter((k) => /font/i.test(k))).toEqual([])
		expect(JSON.stringify(await readDocument(page))).not.toMatch(/font/i)
	})

	test('A long word breaks at the edge', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'a'.repeat(80))] })
		const box = await screenBox(page, 'P')
		const text = await textBox(page, 'P')
		if (!text) throw new Error('no text drawn')
		expect(text.x).toBeGreaterThanOrEqual(box.x - 1)
		expect(text.x + text.w).toBeLessThanOrEqual(box.x + box.w + 1)
		expect(text.y + text.h).toBeLessThanOrEqual(box.y + box.h + 1)
		// On several lines: the word is taller than one line of its own size.
		const size = (await fontSizeOf(page, 'P')) ?? 0
		expect(text.h).toBeGreaterThan(size * 1.3 * 1.5)
	})

	test('A larger box gives a larger font', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, words(20))] })
		const before = await fontSizeOf(page, 'P')
		await click(page, { x: 20, y: 20 })
		await click(page, { x: 200, y: 200 })
		await drag(page, { x: 300, y: 300 }, { x: 500, y: 500 })
		expect(await fontSizeOf(page, 'P')).toBeGreaterThan(before ?? 0)
	})
})

test.describe('A post-it never gets smaller than its text at the smallest size', () => {
	test('The height stops at the text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 600, words(200))] })
		await click(page, { x: 200, y: 300 })
		await drag(page, { x: 200, y: 700 }, { x: 200, y: 150 })
		const stopped = (await readShapes(page))[0]
		expect(stopped?.y).toBe(100)
		expect(stopped?.h).toBeGreaterThan(60)
		expect(stopped?.h).toBeLessThan(600)
		expect(await fontSizeOf(page, 'P')).toBe(8)
		// The text is inside the box, and dragging further changes nothing.
		const box = await screenBox(page, 'P')
		const text = await textBox(page, 'P')
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
		await drag(page, { x: 200, y: 100 + (stopped?.h ?? 0) }, { x: 200, y: 100 })
		expect((await readShapes(page))[0]?.h).toBe(stopped?.h)
	})

	test('Narrowing makes the post-it taller', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 300, 600, words(200))] })
		await click(page, { x: 250, y: 300 })
		// First bring the box down to what the text needs at the smallest size.
		await drag(page, { x: 250, y: 700 }, { x: 250, y: 120 })
		const tight = (await readShapes(page))[0]
		expect(await fontSizeOf(page, 'P')).toBe(8)
		// Then narrow it: the box has to get taller to keep the text inside.
		await drag(
			page,
			{ x: 400, y: 100 + (tight?.h ?? 0) / 2 },
			{ x: 330, y: 100 + (tight?.h ?? 0) / 2 },
		)
		const narrower = (await readShapes(page))[0]
		expect(narrower?.w).toBe(230)
		expect(narrower?.h).toBeGreaterThan(tight?.h ?? 0)
		const box = await screenBox(page, 'P')
		const text = await textBox(page, 'P')
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('The smallest empty post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await drag(page, { x: 300, y: 300 }, { x: -400, y: -400 })
		expect((await readShapes(page))[0]).toMatchObject({ x: 100, y: 100, w: 60, h: 60 })
	})
})

test.describe('A post-it shows its formatted text', () => {
	test('Formatting is kept after leaving the edit mode', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'un **mot** ++ici++')] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		await expect(page.getByTestId('text-P').locator('strong')).toHaveText('mot')
		await expect(page.getByTestId('text-P').locator('u')).toHaveText('ici')
	})

	test('A press on the text selects the post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, '**Titre** du plan')] })
		const strong = await page.getByTestId('text-P').locator('strong').boundingBox()
		if (!strong) throw new Error('no text drawn')
		await page.mouse.click(strong.x + strong.width / 2, strong.y + strong.height / 2)
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await editingId(page)).toBeNull()
	})
})
