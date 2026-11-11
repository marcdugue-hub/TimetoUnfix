import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	applyProperties,
	buildTtufx,
	chooseLanguage,
	click,
	connector,
	editingId,
	editorFontSize,
	editorSelection,
	editorText,
	fontSizeOf,
	freeText,
	lineStarts,
	modifier,
	openEditor,
	openFile,
	openProperties,
	postIt,
	propertiesDescription,
	readShape,
	readTtufx,
	rect,
	saveFile,
	seed,
	words,
} from './helpers'

/**
 * Change `text-marks` (issue #147): the strikethrough mark and the drawing of links, in the
 * editor, on the board, in the files, the exports and the clipboard (spec `rich-text`,
 * "Strikethrough", "Links", "Text is stored as one string in a Markdown-inspired format").
 */

test.beforeEach(async ({ page }) => {
	await openEditor(page)
	await seed(page, { shapes: [postIt('P', 100, 100)] })
})

// ---------------------------------------------------------------- helpers

/** Selects the post-it and opens it for editing; the caret is at the end of its text. */
async function open(page: Page): Promise<void> {
	await click(page, { x: 200, y: 200 })
	await page.keyboard.press('Enter')
	expect(await editingId(page)).toBe('P')
}

/** Leaves the edit mode and returns the text of the post-it as the document holds it. */
async function leave(page: Page): Promise<string | undefined> {
	await page.keyboard.press('Escape')
	expect(await editingId(page)).toBeNull()
	return (await readShape(page, 'P')).text
}

/** Presses a shortcut with the accelerator key of the platform (Cmd on macOS, Ctrl elsewhere). */
async function accel(page: Page, keys: string): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+${keys}`)
}

const selectedText = async (page: Page) => (await editorSelection(page))?.text ?? ''

/** Selects the `n` characters before the caret, and waits until the editor has the selection. */
async function selectBack(page: Page, n: number): Promise<void> {
	for (let i = 0; i < n; i++) await page.keyboard.press('Shift+ArrowLeft')
	await expect.poll(async () => (await selectedText(page)).length).toBe(n)
}

async function selectAll(page: Page): Promise<void> {
	await accel(page, 'a')
	await expect.poll(async () => (await editorSelection(page))?.from).toBe(0)
}

/** Waits until the editor itself has the caret at a position (a collapsed selection). */
async function waitForCaret(page: Page, pos: number): Promise<void> {
	await expect
		.poll(async () => {
			const s = await editorSelection(page)
			return s && s.from === s.to ? s.from : -1
		})
		.toBe(pos)
}

/** Seeds a post-it holding `text`, then opens it. */
async function openWith(page: Page, text: string): Promise<void> {
	await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, text)] })
	await open(page)
}

const toolbar = (page: Page) => page.getByTestId('text-toolbar')
const editor = (page: Page) => page.getByTestId('text-editor-input')
const drawn = (page: Page) => page.getByTestId('text-P')

/** Opens a file whose only shape is the post-it P holding `text`; returns the new window. */
async function openText(page: Page, text: string): Promise<Page> {
	return openFile(
		page,
		buildTtufx({ document: { shapes: [postIt('P', 100, 100, 200, 200, text)] } }),
		'plan.ttufx',
	)
}
const strikeButton = (page: Page) => page.getByTestId('toolbar-strike')

/** The words drawn with a line through them inside `selector`, read from the computed style. */
async function struckWords(page: Page, selector: string): Promise<string[]> {
	return page.evaluate((sel) => {
		const root = document.querySelector(sel)
		if (!root) return []
		const out: string[] = []
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			let struck = false
			for (let el = node.parentElement; el && el !== root.parentElement; el = el.parentElement) {
				if (getComputedStyle(el).textDecorationLine.includes('line-through')) struck = true
			}
			if (struck) out.push(...(node.textContent ?? '').split(/\s+/).filter((w) => w !== ''))
		}
		return out
	}, selector)
}

// ---------------------------------------------------------------- Strikethrough

test.describe('Strikethrough', () => {
	test('The strikethrough button strikes the selection', async ({ page }) => {
		await open(page)
		await page.keyboard.type('un deux')
		await selectBack(page, 4)
		await strikeButton(page).click()
		expect(await editingId(page)).toBe('P')
		expect(await leave(page)).toBe('un ~~deux~~')
		expect(await struckWords(page, '[data-testid="text-P"]')).toEqual(['deux'])
	})

	test('The strikethrough button toggles', async ({ page }) => {
		await open(page)
		await page.keyboard.type('mot')
		await selectAll(page)
		await strikeButton(page).click()
		await strikeButton(page).click()
		expect(await leave(page)).toBe('mot')
	})

	test('Strikethrough on a mixed selection strikes all', async ({ page }) => {
		await openWith(page, 'un ~~deux~~')
		await selectAll(page)
		await strikeButton(page).click()
		expect(await leave(page)).toBe('~~un deux~~')
	})

	test('The strikethrough button with a collapsed caret strikes what is typed next', async ({
		page,
	}) => {
		await open(page)
		await strikeButton(page).click()
		await page.keyboard.type('ab')
		await strikeButton(page).click()
		await page.keyboard.type('cd')
		expect(await leave(page)).toBe('~~ab~~cd')
	})

	test('The strikethrough button shows the format', async ({ page }) => {
		await openWith(page, '~~Alpha~~ beta')
		const pressed = async () => (await strikeButton(page).getAttribute('aria-pressed')) === 'true'
		await page.keyboard.press('End')
		await waitForCaret(page, 11)
		// The caret inside "Alpha".
		for (let i = 1; i <= 8; i++) {
			await page.keyboard.press('ArrowLeft')
			await waitForCaret(page, 11 - i)
		}
		await expect.poll(pressed).toBe(true)
		// "Al" is selected.
		await selectBack(page, 2)
		await expect.poll(pressed).toBe(true)
		// "beta" is selected.
		await page.keyboard.press('ArrowRight')
		await waitForCaret(page, 3)
		for (let i = 4; i <= 11; i++) {
			await page.keyboard.press('ArrowRight')
			await waitForCaret(page, i)
		}
		await selectBack(page, 4)
		await expect.poll(pressed).toBe(false)
	})

	test('The strikethrough button has a pictogram and a name', async ({ page }) => {
		await openWith(page, 'Alpha')
		const shown = async () =>
			strikeButton(page).evaluate((b) => ({
				pictogram: b.querySelector('svg, img') !== null,
				words: (b as HTMLElement).innerText.trim(),
				name: b.getAttribute('aria-label'),
				tooltip: b.getAttribute('title'),
			}))
		expect(await shown()).toEqual({
			pictogram: true,
			words: '',
			name: 'Strikethrough',
			tooltip: 'Strikethrough',
		})
		await page.keyboard.press('Escape')
		await chooseLanguage(page, 'fr')
		await open(page)
		expect(await shown()).toEqual({ pictogram: true, words: '', name: 'Barré', tooltip: 'Barré' })
	})
})

// ---------------------------------------------------------------- the toolbar

test.describe('A formatting toolbar while editing', () => {
	test('The strikethrough button follows the underline button', async ({ page }) => {
		await openWith(page, 'Alpha')
		const ids = await toolbar(page)
			.locator('[data-testid^="toolbar-"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
		const marks = ['toolbar-bold', 'toolbar-italic', 'toolbar-underline', 'toolbar-strike']
		const at = ids.indexOf('toolbar-bold')
		expect(at).toBeGreaterThanOrEqual(0)
		expect(ids.slice(at, at + 5)).toEqual([...marks, 'toolbar-h1'])
	})
})

// ---------------------------------------------------------------- the stored format

test.describe('Text is stored as one string in a Markdown-inspired format', () => {
	test('Strikethrough is written', async ({ page }) => {
		await open(page)
		await page.keyboard.type('un deux trois')
		for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft')
		await selectBack(page, 4)
		await strikeButton(page).click()
		expect(await leave(page)).toBe('un ~~deux~~ trois')
	})

	test('Strikethrough takes its place in the fixed order', async ({ page }) => {
		await open(page)
		await page.keyboard.type('mot')
		await selectAll(page)
		await strikeButton(page).click()
		await accel(page, 'i')
		await accel(page, 'u')
		await accel(page, 'b')
		expect(await leave(page)).toBe('++~~***mot***~~++')
	})
})

test.describe('Text is stored as one string in a Markdown-inspired format', () => {
	test('Tildes typed as text are kept as text', async ({ page }) => {
		const typed = '~~a~~ ~b \\~'
		await open(page)
		await page.keyboard.type(typed)
		expect(await editorText(page)).toBe(typed)
		await expect(editor(page).locator('s')).toHaveCount(0)
		expect(await leave(page)).toBe('\\~\\~a\\~\\~ \\~b \\\\\\~')
		await expect(drawn(page)).toHaveText(typed)
		await expect(drawn(page).locator('s')).toHaveCount(0)
		// And the same after the document is saved and opened again.
		const opened = await openFile(page, (await saveFile(page)).bytes)
		await expect(drawn(opened)).toHaveText(typed)
		await expect(drawn(opened).locator('s')).toHaveCount(0)
	})

	test('A malformed strikethrough is read as its characters', async ({ page }) => {
		const text = '~~~~ ~~ouvert ~ seul [a](https://unfix.com'
		const opened = await openText(page, text)
		await expect(drawn(opened)).toHaveText(text)
		await expect(drawn(opened).locator('s, a')).toHaveCount(0)
	})

	test('Every mark survives a save and an open', async ({ page }) => {
		const text = '~~a~~ [b](https://unfix.com) [++~~***c***~~++](mailto:team@unfix.com)'
		const opened = await openText(page, text)
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect(saved.document.shapes[0]?.text).toBe(text)
		const again = await openFile(opened, (await saveFile(opened)).bytes)
		await expect(drawn(again).locator('s')).toHaveCount(2)
		await expect(drawn(again).locator('s').first()).toHaveText('a')
		await expect(drawn(again).locator('a').first()).toHaveText('b')
		await expect(drawn(again).locator('a u s strong em')).toHaveText('c')
		expect(
			await drawn(again)
				.locator('a')
				.evaluateAll((links) => links.map((l) => l.getAttribute('href'))),
		).toEqual(['https://unfix.com', 'mailto:team@unfix.com'])
	})
})

test.describe('Strikethrough', () => {
	test('No shortcut strikes the text', async ({ page }) => {
		await open(page)
		await page.keyboard.type('mot')
		await selectAll(page)
		const download = page.waitForEvent('download')
		await page.keyboard.press(`${await modifier(page)}+Shift+s`)
		// The Save As of the web build: the file is downloaded.
		const saved = readTtufx(new Uint8Array(await readFile(await (await download).path())))
		expect(saved.document.shapes[0]?.text).toBe('mot')
		if ((await editingId(page)) !== null) await page.keyboard.press('Escape')
		expect((await readShape(page, 'P')).text).toBe('mot')
		await expect(drawn(page).locator('s')).toHaveCount(0)
	})
})

test.describe('The description of the document uses the formatting of a text', () => {
	test('A struck description of a file is written back unchanged', async ({ page }) => {
		const description = '~~ancien~~ [plan](https://unfix.com)'
		const opened = await openFile(page, buildTtufx({ document: { shapes: [], description } }))
		await openProperties(opened)
		await expect(propertiesDescription(opened).locator('s')).toHaveText('ancien')
		await expect(propertiesDescription(opened).locator('a')).toHaveText('plan')
		await applyProperties(opened)
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect(saved.document.description).toBe(description)
	})
})

// ---------------------------------------------------------------- the drawing

test.describe('Strikethrough', () => {
	test('The line through is drawn in the editor and on the board', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, '~~Alpha~~ beta')] })
		const board = '[data-testid="text-P"]'
		const inEditor = '[data-testid="text-editor-input"]'
		expect(await struckWords(page, board)).toEqual(['Alpha'])
		const size = await fontSizeOf(page, 'P')
		const lines = await lineStarts(page, board)
		await open(page)
		expect(await struckWords(page, inEditor)).toEqual(['Alpha'])
		expect(await editorFontSize(page)).toBe(size)
		expect(await lineStarts(page, inEditor)).toEqual(lines)
		expect(await leave(page)).toBe('~~Alpha~~ beta')
		expect(await struckWords(page, board)).toEqual(['Alpha'])
		expect(await fontSizeOf(page, 'P')).toBe(size)
		expect(await lineStarts(page, board)).toEqual(lines)
	})

	test('Strikethrough does not change the fit', async ({ page }) => {
		const text = words(40)
		await seed(page, {
			shapes: [
				postIt('A', 100, 100, 200, 200, text),
				postIt('B', 400, 100, 200, 200, `~~${text}~~`),
			],
		})
		expect(await struckWords(page, '[data-testid="text-B"]')).toEqual(text.split(' '))
		expect(await fontSizeOf(page, 'B')).toBe(await fontSizeOf(page, 'A'))
		const starts = await lineStarts(page, '[data-testid="text-A"]')
		expect(starts.length).toBeGreaterThan(1)
		expect(await lineStarts(page, '[data-testid="text-B"]')).toEqual(starts)
	})

	test('A free text and a label are struck through', async ({ page }) => {
		const cases = [
			{ shape: freeText('T', 100, 100, { text: 'Ops' }), at: { x: 200, y: 110 } },
			{
				shape: {
					id: 'L',
					kind: 'crewGovernance',
					x: 300,
					y: 300,
					w: 452,
					h: 44,
					text: 'Ops',
				} as never,
				at: { x: 350, y: 322 },
			},
		]
		for (const { shape, at } of cases) {
			const id = (shape as { id: string }).id
			await seed(page, { shapes: [shape] })
			await click(page, at)
			await page.keyboard.press('Enter')
			expect(await editingId(page)).toBe(id)
			await selectAll(page)
			await strikeButton(page).click()
			await page.keyboard.press('Escape')
			expect(await editingId(page)).toBeNull()
			expect((await readShape(page, id)).text, id).toBe('~~Ops~~')
			expect(await struckWords(page, `[data-testid="text-${id}"]`), id).toEqual(['Ops'])
		}
	})

	test('The label of a connector draws a strikethrough it holds', async ({ page }) => {
		const k = {
			...connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			text: '::center:: ~~Yes~~',
		}
		await seed(page, {
			shapes: [rect('A', 100, 100), rect('B', 400, 100), k],
			settings: { nonOverlap: false, guides: false },
		} as never)
		expect(await struckWords(page, '[data-testid="text-k"]')).toEqual(['Yes'])
		const box = await page.getByTestId('text-k').boundingBox()
		if (!box) throw new Error('no label drawn')
		await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
		expect(await editingId(page)).toBe('k')
		await expect(toolbar(page)).toBeVisible()
		expect(await struckWords(page, '[data-testid="text-editor-input"]')).toEqual(['Yes'])
		await expect(strikeButton(page)).toHaveCount(0)
	})
})
