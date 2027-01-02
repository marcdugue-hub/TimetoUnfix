import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	bar,
	base,
	brokenWords,
	click,
	drag,
	dragShapeBy,
	drawnOrder,
	editingId,
	editorFontSize,
	editorSelection,
	editorText,
	fitFor,
	fontFamilyOf,
	fontSizeOf,
	lineStarts,
	moveTo,
	openEditor,
	part,
	postIt,
	press,
	pressedTools,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	redo,
	release,
	rotateTo,
	screenBox,
	seed,
	selectedIds,
	setCamera,
	textBox,
	textColorOf,
	toScreen,
	turf,
	turnedBounds,
	undo,
	wheel,
	words,
} from './helpers'

/** The first family of a computed `font-family`, without its quotes. */
function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

async function isMacPlatform(page: Page): Promise<boolean> {
	return page.evaluate(() => /Mac/i.test(navigator.platform))
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Entering the edit mode of a text', () => {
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

	test('A double click on a Turf opens its label', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 100, 100, 300, 120)] })
		const at = await toScreen(page, { x: 250, y: 160 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await selectedIds(page)).toEqual(['T'])
		expect(await editingId(page)).toBe('T')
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

	test('A word is not broken when a smaller size holds it', async ({ page }) => {
		for (const sentence of [
			'Anticonstitutionnellement',
			'Est-ce que maintenant cela fonctionne ?',
			'Ok, le copier coller ne fonctionne pas encore',
		]) {
			for (const w of [160, 200, 240, 300]) {
				await seed(page, { shapes: [postIt('P', 100, 100, w, 200, sentence)] })
				const size = (await fontSizeOf(page, 'P')) ?? 0
				expect(size, `${sentence} at ${w}`).toBeGreaterThanOrEqual(8)
				expect(await brokenWords(page, '[data-testid="text-P"]'), `${sentence} at ${w}`).toEqual([])
			}
		}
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
		// An empty point of the board, well away from the top bar: `document-properties` gives the
		// File group one button more, and the point (20, 20) now lies under the Properties button.
		await click(page, { x: 800, y: 650 })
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
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('mot')
		for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft')
		// The editor learns of the selection from the browser: wait for it before the shortcut.
		await expect.poll(async () => (await editorSelection(page))?.text).toBe('mot')
		await page.keyboard.press(`${(await isMacPlatform(page)) ? 'Meta' : 'Control'}+b`)
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		await expect(page.getByTestId('text-P').locator('strong')).toHaveText('mot')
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

/** A post-it that is selected and then opened with Enter. */
async function open(page: Page, at = { x: 200, y: 200 }) {
	await click(page, at)
	await page.keyboard.press('Enter')
	expect(await editingId(page)).not.toBeNull()
}

const textOf = async (page: Page, id = 'P') => (await readShape(page, id)).text

test.describe('A created post-it opens for editing', () => {
	test('A created post-it is open for editing', async ({ page }) => {
		await armTool(page, 'postIt')
		await click(page, { x: 400, y: 300 })
		const created = (await readShapes(page))[0]
		expect(created).toMatchObject({ kind: 'postIt', x: 300, y: 200, w: 200, h: 200 })
		expect(await selectedIds(page)).toEqual([created?.id])
		expect(await pressedTools(page)).toEqual([])
		expect(await editingId(page)).toBe(created?.id)
		await expect(page.getByTestId('text-editor-input')).toBeFocused()
	})

	test('Typing right after creation loses no character', async ({ page }) => {
		await armTool(page, 'postIt')
		await click(page, { x: 400, y: 300 })
		await page.keyboard.type('Bonjour')
		await page.keyboard.press('Escape')
		const created = (await readShapes(page))[0]
		expect(created?.text).toBe('Bonjour')
	})

	test('An empty post-it is kept', async ({ page }) => {
		await armTool(page, 'postIt')
		await click(page, { x: 400, y: 300 })
		await page.keyboard.press('Escape')
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]?.text).toBeUndefined()
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await editingId(page)).toBeNull()
	})
})

test.describe('Entering the edit mode of a text', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Alpha')] })
	})

	test('Double click opens the post-it', async ({ page }) => {
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Alpha')
	})

	test('Enter opens the selected post-it', async ({ page }) => {
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Alpha')
	})

	test('The caret starts at the end', async ({ page }) => {
		await open(page)
		await page.keyboard.type('!')
		await page.keyboard.press('Escape')
		expect(await textOf(page)).toBe('Alpha!')
	})

	test('Typing right after a double click loses nothing', async ({ page }) => {
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		await page.keyboard.type('Beta')
		await page.keyboard.press('Escape')
		expect(await textOf(page)).toBe('AlphaBeta')
	})
})

test.describe('Leaving the edit mode', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100), turf('T', 500, 100, 200, 100)],
		})
	})

	test('Escape keeps the text and the selection', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Plan')
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		expect(await textOf(page)).toBe('Plan')
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A click on the canvas keeps the text', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Plan')
		await click(page, { x: 600, y: 600 })
		expect(await editingId(page)).toBeNull()
		expect(await textOf(page)).toBe('Plan')
		expect(await selectedIds(page)).toEqual([])
	})

	test('A click on another shape selects it', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Plan')
		await click(page, { x: 600, y: 150 })
		expect(await editingId(page)).toBeNull()
		expect(await textOf(page)).toBe('Plan')
		expect(await selectedIds(page)).toEqual(['T'])
	})

	test('A palette button leaves the edit mode and arms the tool', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Plan')
		await page.getByTestId('palette-turfTeamOfTeams').click()
		expect(await editingId(page)).toBeNull()
		expect(await textOf(page)).toBe('Plan')
		expect(await pressedTools(page)).toEqual(['turfTeamOfTeams'])
	})
})

test.describe('While editing, the keyboard and the pointer belong to the text', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
	})

	test('Backspace erases text and keeps the shape', async ({ page }) => {
		await open(page)
		await page.keyboard.type('ab')
		await page.keyboard.press('Backspace')
		expect(await editorText(page)).toBe('a')
		expect(await readShapes(page)).toHaveLength(1)
	})

	test('Fast keys are all applied', async ({ page }) => {
		await open(page)
		const line = 'abcdefghijklmnopqrstuvwxyz0123456789ABCD'
		await page.keyboard.type(line)
		for (let i = 0; i < 16; i++) await page.keyboard.press('ArrowLeft')
		await page.keyboard.type('X')
		await page.keyboard.press('Escape')
		expect(await textOf(page)).toBe(`${line.slice(0, 24)}X${line.slice(24)}`)
	})

	test('A drag inside the open post-it selects text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Alpha beta gamma')] })
		await open(page)
		const before = await readShape(page, 'P')
		const box = await page.getByTestId('text-editor-input').boundingBox()
		if (!box) throw new Error('no editor')
		const y = box.y + 24
		await page.mouse.move(box.x + 16, y)
		await page.mouse.down()
		await page.mouse.move(box.x + 120, y, { steps: 8 })
		await page.mouse.up()
		const selected = await page.evaluate(() => window.getSelection()?.toString() ?? '')
		expect(selected.length).toBeGreaterThan(0)
		expect(await readShape(page, 'P')).toEqual(before)
		expect(await editingId(page)).toBe('P')
	})

	test('The camera still moves', async ({ page }) => {
		await open(page)
		const before = (await page.evaluate(() => window.__e2e?.readCamera())) ?? {
			x: 0,
			y: 0,
			zoom: 1,
		}
		await wheel(page, { x: 600, y: 500 }, { y: 120 })
		await wheel(page, { x: 600, y: 500 }, { y: -100 }, { ctrl: true })
		// The wheel over the open post-it itself moves the camera too.
		await wheel(page, { x: 200, y: 200 }, { x: 30 })
		const after = (await page.evaluate(() => window.__e2e?.readCamera())) ?? before
		expect(after).not.toEqual(before)
		expect(after.zoom).not.toBe(before.zoom)
		expect(await editingId(page)).toBe('P')
		const box = await screenBox(page, 'P')
		const editor = await page.getByTestId('text-editor').boundingBox()
		expect(editor?.x).toBeCloseTo(box.x, 0)
		expect(editor?.y).toBeCloseTo(box.y, 0)
		expect(editor?.width).toBeCloseTo(box.w, 0)
		expect(editor?.height).toBeCloseTo(box.h, 0)
	})
})

test.describe('The text is fitted to the post-it', () => {
	test('A short text is large and a long text is small', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100), postIt('Q', 400, 100)] })
		await open(page)
		await page.keyboard.type('Oui')
		await page.keyboard.press('Escape')
		await open(page, { x: 500, y: 200 })
		await page.keyboard.type('Oui ')
		await page.keyboard.insertText(words(300))
		await page.keyboard.press('Escape')
		const short = await fontSizeOf(page, 'P')
		const long = await fontSizeOf(page, 'Q')
		expect(short).toBeGreaterThan(long ?? 0)
		for (const size of [short, long]) {
			expect(size).toBeGreaterThanOrEqual(8)
			expect(size).toBeLessThanOrEqual(72)
		}
	})

	test('The text fits the box', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await open(page)
		await page.keyboard.type('Premier paragraphe du plan')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Deuxieme paragraphe avec quelques mots de plus')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Troisieme')
		await page.keyboard.press('Escape')
		const box = await screenBox(page, 'P')
		const text = await textBox(page, 'P')
		if (!text) throw new Error('no text')
		expect(text.y + text.h).toBeLessThanOrEqual(box.y + box.h - 12 + 1)
		expect(text.x + text.w).toBeLessThanOrEqual(box.x + box.w - 12 + 1)
		// One size more would not fit: the page computes the fit afresh for one size more.
		const size = (await fontSizeOf(page, 'P')) ?? 0
		const bigger = await page.evaluate((px) => {
			const el = document.querySelector('[data-testid="text-P"]')
			if (!el) return Number.NaN
			const clone = el.cloneNode(true) as HTMLElement
			clone.style.cssText = `position:fixed;left:-9999px;top:0;visibility:hidden;box-sizing:content-box;padding:0;height:auto;width:176px;font-size:${px + 1}px`
			document.body.append(clone)
			const h = clone.getBoundingClientRect().height
			clone.remove()
			return h
		}, size)
		expect(bigger).toBeGreaterThan(176)
	})

	test('No intermediate size is drawn', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await open(page)
		await page.evaluate(() => {
			const el = document.querySelector('[data-testid="text-editor-input"]')
			const seen: string[] = []
			;(window as unknown as { __sizes: string[] }).__sizes = seen
			new MutationObserver(() => seen.push(el?.getAttribute('data-fontsize') ?? '')).observe(
				el as Element,
				{ attributes: true, attributeFilter: ['data-fontsize'] },
			)
		})
		const typed = 'Les mots du plan de la semaine prochaine'.slice(0, 30)
		let text = ''
		for (const ch of typed) {
			const before = await page.evaluate(
				() => (window as unknown as { __sizes: string[] }).__sizes.length,
			)
			await page.keyboard.type(ch)
			text += ch
			const sizes = await page.evaluate(() => (window as unknown as { __sizes: string[] }).__sizes)
			// At most one change per key press...
			expect(sizes.length - before).toBeLessThanOrEqual(1)
			// ...and the size after each key is the final size for the text so far.
			const now = await editorFontSize(page)
			expect(now).toBe(await fitFor(page, text, 200, 200))
		}
	})
})

test.describe('A post-it grows in height when its text does not fit', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
	})

	test('A very long text grows the post-it', async ({ page }) => {
		await open(page)
		await page.keyboard.insertText(words(600))
		await page.keyboard.press('Escape')
		const shape = await readShape(page, 'P')
		expect(shape.h).toBeGreaterThan(200)
		expect(await fontSizeOf(page, 'P')).toBe(8)
		const box = await screenBox(page, 'P')
		const text = await textBox(page, 'P')
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('The growth is shown while typing', async ({ page }) => {
		await open(page)
		await page.keyboard.insertText(words(600))
		const drawn = await page.getByTestId('shape-P').boundingBox()
		expect(drawn?.height).toBeGreaterThan(200 + 10)
		const editor = await page.getByTestId('text-editor').boundingBox()
		expect(editor?.height).toBeGreaterThan(200 + 10)
		const input = await page.getByTestId('text-editor-input').boundingBox()
		expect((input?.y ?? 0) + (input?.height ?? 0)).toBeLessThanOrEqual(
			(drawn?.y ?? 0) + (drawn?.height ?? 0) + 3,
		)
		// The document keeps its height until the edit mode is left.
		expect((await readShape(page, 'P')).h).toBe(200)
	})

	test('Erasing text does not shrink the post-it', async ({ page }) => {
		await open(page)
		await page.keyboard.insertText(words(600))
		await page.keyboard.press('Escape')
		const grown = (await readShape(page, 'P')).h
		await open(page, { x: 200, y: 200 })
		await page.keyboard.press(`${(await isMacPlatform(page)) ? 'Meta' : 'Control'}+a`)
		await page.keyboard.type('court')
		await page.keyboard.press('Escape')
		expect(await textOf(page)).toBe('court')
		expect((await readShape(page, 'P')).h).toBe(grown)
	})

	test('Undo gives back the text and the height', async ({ page }) => {
		await open(page)
		await page.keyboard.insertText(words(600))
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'P')).h).toBeGreaterThan(200)
		await undo(page)
		const back = await readShape(page, 'P')
		expect(back.h).toBe(200)
		expect(back.text).toBeUndefined()
	})
})

test.describe('A post-it shows its formatted text', () => {
	test('Line breaks do not move when leaving the edit mode', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 240, 260)] })
		await open(page, { x: 200, y: 200 })
		await page.keyboard.insertText(words(60))
		const editing = await lineStarts(page, '[data-testid="text-editor-input"]')
		expect(editing.length).toBeGreaterThan(2)
		await page.keyboard.press('Escape')
		expect(await lineStarts(page, '[data-testid="text-P"]')).toEqual(editing)
	})

	test('The editor lays text out with the properties of the drawn text', async ({ page }) => {
		// P is open, Q is drawn: both use the one class of formatted text.
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200, 'abc'), postIt('Q', 400, 100, 200, 200, 'abc')],
		})
		await open(page, { x: 200, y: 200 })
		const layoutOf = (selector: string) =>
			page.evaluate((sel) => {
				const style = getComputedStyle(document.querySelector(sel) as Element)
				return {
					whiteSpace: style.whiteSpace,
					overflowWrap: style.overflowWrap,
					wordBreak: style.wordBreak,
					ligatures: style.fontVariantLigatures,
					features: style.fontFeatureSettings,
				}
			}, selector)
		expect(await layoutOf('[data-testid="text-editor-input"]')).toEqual(
			await layoutOf('[data-testid="text-Q"]'),
		)
	})

	test('The text stays in the box at every width, open or closed', async ({ page }) => {
		const sentence = 'Ok, le copier coller ne fonctionne pas encore'
		for (let w = 120; w <= 400; w += 7) {
			await seed(page, { shapes: [postIt('P', 100, 100, w, 200, sentence)] })
			await open(page, { x: 100 + w / 2, y: 200 })
			const editing = await lineStarts(page, '[data-testid="text-editor-input"]')
			expect(await brokenWords(page, '[data-testid="text-editor-input"]'), `width ${w}`).toEqual([])
			await page.keyboard.press('Escape')
			expect(await lineStarts(page, '[data-testid="text-P"]'), `width ${w}`).toEqual(editing)
			const box = await screenBox(page, 'P')
			const text = await textBox(page, 'P')
			expect((text?.y ?? 0) + (text?.h ?? 0), `width ${w}`).toBeLessThanOrEqual(box.y + box.h + 1)
		}
	})
})

// ------------------------------------------- the text toolbar of the selected Post-it

const textToolbar = (page: Page) => page.getByTestId('post-it-toolbar')

/** The box of the text toolbar in client pixels. */
async function toolbarBox(page: Page) {
	const box = await textToolbar(page).boundingBox()
	if (!box) throw new Error('the text toolbar is not shown')
	return box
}

/** True when the toolbar is above the shape, centered on it, 12 pixels away from its edge. */
async function expectAbove(page: Page, id: string): Promise<void> {
	const anchor = await screenBox(page, id)
	const box = await toolbarBox(page)
	expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
	expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
}

/** The color a `#rrggbb` takes in the computed style. */
function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

test.describe('Selecting one Post-it shows its text toolbar', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
	})

	test('The text toolbar appears on selection', async ({ page }) => {
		await click(page, { x: 400, y: 400 })
		await expect(textToolbar(page)).toBeVisible()
		const ids = await textToolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([
			'post-it-color',
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			// The Lock button ends every formatting bar (change lock-button-placement).
			'lock-button',
		])
		expect(await selectedIds(page)).toEqual(['P'])
		await expectAbove(page, 'P')
	})

	test('The sub-menus of the text toolbar open in a palette', async ({ page }) => {
		await click(page, { x: 400, y: 400 })
		const before = await toolbarBox(page)
		await page.getByTestId('text-font').click()
		await expect(page.getByTestId('font-palette')).toBeVisible()
		expect(await toolbarBox(page)).toEqual(before)
		const palette = await page.getByTestId('font-palette').boundingBox()
		if (!palette) throw new Error('the font palette is not drawn')
		expect(Math.abs(palette.y + palette.height - (before.y - 8))).toBeLessThanOrEqual(1)
	})

	test('The text toolbar goes under the post-it when there is no room', async ({ page }) => {
		await seed(page, { shapes: [postIt('T', 300, 10, 200, 150, 'Plan')] })
		await click(page, { x: 400, y: 80 })
		const anchor = await screenBox(page, 'T')
		const box = await toolbarBox(page)
		expect(box.y).toBeGreaterThanOrEqual(anchor.y + anchor.h + 12 - 1)
		const board = await page.getByTestId('board').boundingBox()
		expect(box.y + box.height).toBeLessThanOrEqual((board?.y ?? 0) + (board?.height ?? 0))
	})

	test('The text toolbar stays inside the board', async ({ page }) => {
		await seed(page, { shapes: [postIt('R', 1000, 300, 200, 150, 'Plan')] })
		await click(page, { x: 1100, y: 370 })
		await expect(textToolbar(page)).toBeVisible()
		const board = await page.getByTestId('board').boundingBox()
		const box = await toolbarBox(page)
		expect(board && box).toBeTruthy()
		if (!board || !box) return
		expect(box.x).toBeGreaterThanOrEqual(board.x - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width + 1)
	})

	test('The text toolbar has no visible text', async ({ page }) => {
		await click(page, { x: 400, y: 400 })
		await expect(textToolbar(page)).toBeVisible()
		const buttons = textToolbar(page).locator('button')
		// Color, font and text color, then minus, plus and Auto of the text size control, then Lock
		// (change lock-button-placement).
		await expect(buttons).toHaveCount(7)
		for (let i = 0; i < 7; i++) {
			const button = buttons.nth(i)
			expect(((await button.getAttribute('aria-label')) ?? '').trim()).not.toBe('')
			expect(((await button.innerText()) ?? '').trim()).toBe('')
		}
	})

	test('The text toolbar hides while the text is open', async ({ page }) => {
		await click(page, { x: 400, y: 400 })
		await expect(textToolbar(page)).toBeVisible()
		const at = await toScreen(page, { x: 400, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
		await expect(textToolbar(page)).toHaveCount(0)
		await page.keyboard.press('Escape')
		await expect(textToolbar(page)).toBeVisible()
	})

	test('The text toolbar hides while the post-it is dragged and follows it after the drop', async ({
		page,
	}) => {
		await click(page, { x: 400, y: 400 })
		await expect(textToolbar(page)).toBeVisible()
		await press(page, { x: 400, y: 400 })
		await moveTo(page, { x: 500, y: 420 })
		await expect(textToolbar(page)).toHaveCount(0)
		await release(page)
		await expect(textToolbar(page)).toBeVisible()
		await expectAbove(page, 'P')
	})

	test('The text toolbar is not shown for two shapes', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 300, 300, 200, 200, 'Plan'),
				{ id: 'C', kind: 'crewBar', x: 100, y: 100, w: 452, h: 44 },
			],
		})
		await click(page, { x: 400, y: 400 })
		await click(page, { x: 300, y: 120 }, { shift: true })
		expect((await selectedIds(page)).length).toBe(2)
		await expect(textToolbar(page)).toHaveCount(0)
	})

	test('The text toolbar is not shown with no selection', async ({ page }) => {
		await click(page, { x: 400, y: 400 })
		await expect(textToolbar(page)).toBeVisible()
		await click(page, { x: 900, y: 600 })
		await expect(textToolbar(page)).toHaveCount(0)
	})

	test('The toolbar of a turned Post-it stays above its turned box', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 45)
		const bounds = await turnedBounds(page, 'P')
		const top = await toScreen(page, { x: bounds.x, y: bounds.y })
		const box = await toolbarBox(page)
		// The bottom edge of the toolbar is 12 screen pixels above the top of the turned box, and
		// the whole toolbar is inside the board.
		expect(Math.abs(box.y + box.height - (top.y - 12))).toBeLessThanOrEqual(1)
		const board = await page.getByTestId('board').boundingBox()
		expect(box.y).toBeGreaterThanOrEqual((board?.y ?? 0) - 1)
		expect(box.y + box.height).toBeLessThanOrEqual((board?.y ?? 0) + (board?.height ?? 0))
	})

	test('The text toolbar follows the camera', async ({ page }) => {
		await click(page, { x: 400, y: 400 })
		await expectAbove(page, 'P')
		await wheel(page, { x: 700, y: 400 }, { x: -120, y: -40 })
		await expectAbove(page, 'P')
	})

	test('A press on the text toolbar keeps the selection', async ({ page }) => {
		await click(page, { x: 400, y: 400 })
		await page.getByTestId('text-color').click()
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(textToolbar(page)).toBeVisible()
	})

	test('The text toolbar works with the keyboard', async ({ page }) => {
		await click(page, { x: 400, y: 400 })
		for (let i = 0; i < 20; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'text-font') break
			await page.keyboard.press('Tab')
		}
		expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe(
			'text-font',
		)
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('font-palette')).toBeVisible()
	})

	test('The style of an edited post-it is kept', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 250, 250, 250)] })
		const at = await toScreen(page, { x: 420, y: 380 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Plan')
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		await page.keyboard.press('Escape')
		expect(firstFamily(await fontFamilyOf(page, 'P'))).toBe('Caveat')
		expect(await textColorOf(page, 'P')).toBe(rgb('6c3faf'))
		expect((await readShape(page, 'P')).text).toBe('Plan')
	})
})

// ------------------------------------------------------------- the six colors of a Post-it

/** The three channels of a `#rrggbb`. */
function channels(hex: string): number[] {
	return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
}

/** The border the page draws for a fill: each channel at 0.8, rounded (`apps/editor/src/app/colors.ts`). */
function darkerTone(hex: string): string {
	const tone = channels(hex).map((c) =>
		Math.round(c * 0.8)
			.toString(16)
			.padStart(2, '0'),
	)
	return `#${tone.join('')}`
}

/** The relative luminance of a `#rrggbb`, as WCAG computes it. */
function luminance(hex: string): number {
	const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
	const [r = 0, g = 0, b = 0] = channels(hex).map((c) => linear(c / 255))
	return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** The contrast ratio of a fill and the text drawn on it. */
function contrast(fill: string, text: string): number {
	const [high = 0, low = 0] = [luminance(fill), luminance(text)].sort((a, b) => b - a)
	return (high + 0.05) / (low + 0.05)
}

/** The colour of the text of the kind of a Post-it. */
const POST_IT_TEXT = '#1f1f1f'

/** The `data-testid` of the six swatches, in the order of the palette. */
const SWATCHES = ['yellow', 'pink', 'green', 'blue', 'orange', 'grey']

/** The fill the palette gives each swatch, in the same order: yellow is the default of the kind. */
const FILLS: Record<string, string> = {
	yellow: '#fff3a0',
	pink: '#ffd1dc',
	green: '#c7e9b8',
	blue: '#bfdcf5',
	orange: '#ffd8a8',
	grey: '#dcdcdc',
}

/** Opens the colour palette of the selected Post-it and presses one of its six swatches. */
async function giveColor(page: Page, key: string): Promise<void> {
	await page.getByTestId('post-it-color').click()
	await expect(page.getByTestId('post-it-color-palette')).toBeVisible()
	await page.getByTestId(`post-it-color-${key}`).click()
}

/** The fields of a shape but its colour. */
function withoutFill(shape: object): Record<string, unknown> {
	return Object.fromEntries(Object.entries(shape).filter(([key]) => key !== 'fill'))
}

/** The fill and the border drawn for the figure of a Post-it. */
async function drawnColors(page: Page, id = 'P'): Promise<{ fill: string; stroke: string }> {
	const body = part(page, id, 'body')
	return {
		fill: (await body.getAttribute('fill')) ?? '',
		stroke: (await body.getAttribute('stroke')) ?? '',
	}
}

test.describe('A Post-it takes one of six colors', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
	})

	test('The six colors are offered in order', async ({ page }) => {
		await page.getByTestId('post-it-color').click()
		const palette = page.getByTestId('post-it-color-palette')
		await expect(palette).toBeVisible()
		const swatches = palette.locator('button')
		expect(
			await swatches.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? '')),
		).toEqual(SWATCHES.map((key) => `post-it-color-${key}`))
		expect(
			await swatches.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? '')),
		).toEqual(['Yellow', 'Pink', 'Green', 'Blue', 'Orange', 'Grey'])
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A new Post-it is yellow and marks the default', async ({ page }) => {
		await armTool(page, 'postIt')
		await click(page, { x: 700, y: 500 })
		await page.keyboard.press('Escape')
		const created = (await readShapes(page)).find((s) => s.id !== 'P')
		const id = created?.id ?? ''
		expect(await readShape(page, id)).not.toHaveProperty('fill')
		expect(await drawnColors(page, id)).toEqual({ fill: '#fff3a0', stroke: '#d9c24a' })
		await page.getByTestId('post-it-color').click()
		await expect(page.getByTestId('post-it-color-yellow')).toHaveAttribute('aria-pressed', 'true')
		for (const key of SWATCHES.slice(1)) {
			await expect(page.getByTestId(`post-it-color-${key}`)).toHaveAttribute(
				'aria-pressed',
				'false',
			)
		}
	})

	test('The current color is marked', async ({ page }) => {
		await giveColor(page, 'green')
		await page.getByTestId('post-it-color').click()
		await expect(page.getByTestId('post-it-color-green')).toHaveAttribute('aria-pressed', 'true')
		for (const key of SWATCHES.filter((k) => k !== 'green')) {
			await expect(page.getByTestId(`post-it-color-${key}`)).toHaveAttribute(
				'aria-pressed',
				'false',
			)
		}
	})

	test('Choosing a color changes the fill and the border and closes the palette', async ({
		page,
	}) => {
		await giveColor(page, 'pink')
		await expect(page.getByTestId('post-it-color-palette')).toHaveCount(0)
		expect(await drawnColors(page)).toEqual({ fill: '#ffd1dc', stroke: '#cca7b0' })
		expect((await readShape(page, 'P')).fill).toBe('#ffd1dc')
	})

	test('The border is a darker tone of the fill', async ({ page }) => {
		const read: { fill: string; stroke: string }[] = []
		for (const key of ['blue', 'orange']) {
			await giveColor(page, key)
			read.push(await drawnColors(page))
		}
		for (const { fill, stroke } of read) {
			expect(stroke).toBe(darkerTone(fill))
			const [fillChannels, strokeChannels] = [channels(fill), channels(stroke)]
			for (let i = 0; i < 3; i++) {
				expect(strokeChannels[i]).toBeLessThan(fillChannels[i] ?? 0)
			}
		}
		expect(read[0]?.fill).not.toBe(read[1]?.fill)
		expect(read[0]?.stroke).not.toBe(read[1]?.stroke)
	})

	test('Choosing the default removes the color', async ({ page }) => {
		await giveColor(page, 'pink')
		expect((await readShape(page, 'P')).fill).toBe('#ffd1dc')
		await giveColor(page, 'yellow')
		expect(await drawnColors(page)).toEqual({ fill: '#fff3a0', stroke: '#d9c24a' })
		expect(await readShape(page, 'P')).not.toHaveProperty('fill')
	})

	test('The text stays readable on every color', async ({ page }) => {
		for (const key of SWATCHES) {
			await giveColor(page, key)
			const { fill } = await drawnColors(page)
			expect(fill, key).toBe(FILLS[key])
			expect(await textColorOf(page, 'P'), key).toBe(rgb(POST_IT_TEXT.slice(1)))
			expect(contrast(fill, POST_IT_TEXT), key).toBeGreaterThanOrEqual(7)
		}
	})

	test('Escape closes the color palette and keeps the color', async ({ page }) => {
		await giveColor(page, 'green')
		const before = await readShape(page, 'P')
		const history = await readHistory(page)
		await page.getByTestId('post-it-color').click()
		await expect(page.getByTestId('post-it-color-palette')).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('post-it-color-palette')).toHaveCount(0)
		expect(await readShape(page, 'P')).toEqual(before)
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await readHistory(page)).toEqual(history)
	})
})

test.describe('The color of a Post-it belongs to the shape', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, '**Plan**')] })
		await click(page, { x: 400, y: 400 })
	})

	test('The color is not in the text', async ({ page }) => {
		await giveColor(page, 'orange')
		expect((await readShape(page, 'P')).text).toBe('**Plan**')
		expect((await readShape(page, 'P')).fill).toBe('#ffd8a8')
		expect(await drawnColors(page)).toEqual({ fill: '#ffd8a8', stroke: darkerTone('#ffd8a8') })
	})

	test('A color keeps the other fields of the Post-it', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'P',
					kind: 'postIt',
					x: 300,
					y: 300,
					w: 220,
					h: 400,
					angle: 30,
					text: words(300),
				},
			],
		})
		await click(page, { x: 400, y: 450 })
		const before = await readShape(page, 'P')
		await giveColor(page, 'green')
		const after = await readShape(page, 'P')
		expect(withoutFill(after)).toEqual(withoutFill(before))
		expect(after.id).toBe(before.id)
		expect(after.w).toBe(before.w)
		expect(after.h).toBe(before.h)
		expect(after.angle).toBe(30)
		expect(after.text).toBe(before.text)
		expect(after.fill).toBe('#c7e9b8')
		expect(await drawnColors(page)).toEqual({ fill: '#c7e9b8', stroke: darkerTone('#c7e9b8') })
		// The note is still turned: only its colour changed.
		const transform = await page.getByTestId('shape-P').getAttribute('transform')
		expect(transform).toContain('rotate(30)')
	})
})

test.describe('A post-it is a free shape', () => {
	test('A post-it can be sent below an image', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('K', undefined, 100, 120, 452, 44),
				{ id: 'I', kind: 'image', x: 150, y: 150, w: 200, h: 200 },
				postIt('P', 100, 100),
			],
		})
		await click(page, { x: 110, y: 110 })
		expect(await selectedIds(page)).toEqual(['P'])
		await page.keyboard.press('[')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['K', 'P', 'I'])
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['I'])
	})
})

test.describe('The Post-it toolbar holds the text size control', () => {
	const selectNote = async (page: Page) => {
		await seed(page, { shapes: [postIt('P', 300, 200, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['P'])
	}

	test('The Post-it toolbar holds the size control', async ({ page }) => {
		await selectNote(page)
		const bar = page.getByTestId('post-it-toolbar')
		await expect(bar.getByTestId('text-size')).toBeVisible()
		// Right after the text color button.
		const order = await bar.evaluate((el) =>
			Array.from(el.querySelectorAll('[data-testid="text-color"], [data-testid="text-size"]')).map(
				(n) => n.getAttribute('data-testid'),
			),
		)
		expect(order).toEqual(['text-color', 'text-size'])
		const ids = await bar
			.getByTestId('text-size')
			.locator('[data-testid]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual(['text-size-minus', 'text-size-input', 'text-size-plus', 'text-size-auto'])
	})

	test('The size control of the Post-it toolbar works with the keyboard', async ({ page }) => {
		await selectNote(page)
		await page.getByTestId('text-size-input').fill('30')
		await page.keyboard.press('Tab')
		await expect.poll(async () => (await readShape(page, 'P')).fontSize).toBe(30)
		await expect(page.getByTestId('text-size-plus')).toBeFocused()
		await page.keyboard.press('Enter')
		await expect.poll(async () => (await readShape(page, 'P')).fontSize).toBe(31)
		await page.keyboard.press('Space')
		await expect.poll(async () => (await readShape(page, 'P')).fontSize).toBe(32)
	})
})

/** Types a size in the size field of the shown toolbar and presses Enter. */
async function typeTextSize(page: Page, value: string): Promise<void> {
	const field = page.getByTestId('text-size-input')
	await field.fill(value)
	await field.press('Enter')
}

const heightOf = async (page: Page, id = 'P') => (await readShape(page, id)).h

test.describe('An imposed text size replaces the fit of a Post-it', () => {
	const selectLong = async (page: Page) => {
		await seed(page, { shapes: [postIt('P', 300, 200, 200, 200, words(40))] })
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['P'])
	}

	test('Typing 24 on a Post-it imposes 24 and the Post-it grows', async ({ page }) => {
		await selectLong(page)
		await typeTextSize(page, '24')
		await expect.poll(() => fontSizeOf(page, 'P')).toBe(24)
		expect((await readShape(page, 'P')).fontSize).toBe(24)
		expect(await heightOf(page)).toBeGreaterThan(200)
		expect((await readShape(page, 'P')).y).toBe(200)
	})

	test('A short text at an imposed size leaves room', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 200, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 300 })
		await typeTextSize(page, '24')
		await expect.poll(() => fontSizeOf(page, 'P')).toBe(24)
		expect(await heightOf(page)).toBe(200)
	})

	test('A smaller size does not shrink the Post-it', async ({ page }) => {
		await selectLong(page)
		await typeTextSize(page, '24')
		await expect.poll(() => heightOf(page)).toBeGreaterThan(200)
		const grown = await heightOf(page)
		await typeTextSize(page, '10')
		await expect.poll(() => fontSizeOf(page, 'P')).toBe(10)
		expect(await heightOf(page)).toBe(grown)
	})

	test('Undo of a size gives back the height', async ({ page }) => {
		await selectLong(page)
		await typeTextSize(page, '24')
		await expect.poll(() => heightOf(page)).toBeGreaterThan(200)
		const grown = await heightOf(page)
		// The shortcut goes to the board once the field has let the focus go.
		await page.getByTestId('text-size-input').blur()
		await undo(page)
		await expect.poll(() => heightOf(page)).toBe(200)
		expect((await readShape(page, 'P')).fontSize).toBeUndefined()
		await redo(page)
		await expect.poll(() => heightOf(page)).toBe(grown)
		expect((await readShape(page, 'P')).fontSize).toBe(24)
	})

	test('Auto fits a Post-it again and keeps its height', async ({ page }) => {
		await selectLong(page)
		await typeTextSize(page, '24')
		await expect.poll(() => heightOf(page)).toBeGreaterThan(200)
		const grown = await heightOf(page)
		await page.getByTestId('text-size-auto').click()
		await expect.poll(async () => (await readShape(page, 'P')).fontSize).toBeUndefined()
		expect(await heightOf(page)).toBe(grown)
		const expected = await fitFor(page, words(40), 200, grown)
		expect(await fontSizeOf(page, 'P')).toBe(expected)
	})
})

test.describe('A post-it never gets smaller than its text at the smallest size', () => {
	test('The height stops at the text at its imposed size', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100, 200, 600, words(20)), fontSize: 20 }] })
		await click(page, { x: 200, y: 300 })
		await drag(page, { x: 200, y: 700 }, { x: 200, y: 150 })
		const stopped = await readShape(page, 'P')
		expect(stopped.y).toBe(100)
		expect(stopped.h).toBeLessThan(600)
		expect(await fontSizeOf(page, 'P')).toBe(20)
		// The text at 20 is inside the box: the limit is the text at its imposed size, not at 8.
		const box = await screenBox(page, 'P')
		const text = await textBox(page, 'P')
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
		const at8 = await fitFor(page, words(20), 200, stopped.h)
		expect(at8).toBeGreaterThan(8)
	})
})

test.describe('A post-it is a free shape', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B', 100, 100, 500, 400),
				{ ...turf('T', 190, 210, 300, 160), parent: 'B' },
				bar('C', 'T', 220, 260, 240, 44),
				postIt('P', 260, 230, 100, 100),
			],
			settings: { nonOverlap: true, guides: false },
		})
	})

	test('A post-it moves alone over a Base', async ({ page }) => {
		const before = await readShapes(page)
		await dragShapeBy(page, 'P', { x: 70, y: 30 })
		const after = before.map((s) => (s.id === 'P' ? { ...s, x: 330, y: 260 } : s))
		expect(await readShapes(page)).toEqual(after)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		await redo(page)
		expect(await readShapes(page)).toEqual(after)
	})

	test('A post-it stays in front', async ({ page }) => {
		expect((await drawnOrder(page)).at(-1)).toBe('P')
		await click(page, { x: 310, y: 280 })
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('Delete removes a selected post-it', async ({ page }) => {
		const before = await readShapes(page)
		await click(page, { x: 310, y: 280 })
		await page.keyboard.press('Delete')
		const remaining = before.filter((s) => s.id !== 'P')
		expect(await readShapes(page)).toEqual(remaining)
		expect(await drawnOrder(page)).not.toContain('P')
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		await redo(page)
		expect(await readShapes(page)).toEqual(remaining)
	})
})
