import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	applyProperties,
	buildTtufx,
	click,
	editingId,
	editorLetters,
	editorSelection,
	editorText,
	fitFor,
	fontFamilyOfEditor,
	freeText,
	labelFrame,
	labelGaps,
	lettersOf,
	modifier,
	openEditor,
	openFile,
	openProperties,
	postIt,
	pressedValigns,
	propertiesDescription,
	propertiesDialog,
	propertiesFormat,
	propertiesLinkInput,
	readDocument,
	readShape,
	readTtufx,
	rotateTo,
	saveFile,
	screenBox,
	seed,
	selectedIds,
	setCamera,
	textBoxOf,
	textColorOfEditor,
	textPoint,
	toScreen,
	turnedBounds,
	typeDescription,
	VALIGNS,
	valignButton,
	valignGroup,
	wheel,
} from './helpers'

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

/** What the text editor has selected: the editor's own state, which a shortcut acts on. */
const selectedText = async (page: Page) => (await editorSelection(page))?.text ?? ''

/**
 * Selects the `n` characters before the caret. The editor learns of the selection from the
 * browser after each key, so the test waits until the editor has it before it presses a shortcut
 * that acts on it: a person cannot press the two within a millisecond, and a loaded machine can.
 */
async function selectBack(page: Page, n: number): Promise<void> {
	for (let i = 0; i < n; i++) await page.keyboard.press('Shift+ArrowLeft')
	await expect.poll(async () => (await selectedText(page)).length).toBe(n)
}

async function selectForward(page: Page, n: number): Promise<void> {
	for (let i = 0; i < n; i++) await page.keyboard.press('Shift+ArrowRight')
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

const editor = (page: Page) => page.getByTestId('text-editor-input')

/** Seeds a post-it holding `text`, then opens it. */
async function openWith(page: Page, text: string): Promise<void> {
	await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, text)] })
	await open(page)
}

// ---------------------------------------------------------------- Text is stored as one string

test.describe('Text is stored as one string in a Markdown-inspired format', () => {
	test('Bold, italic and underline are written', async ({ page }) => {
		await open(page)
		await page.keyboard.type('un deux trois')
		for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft')
		await selectBack(page, 4)
		await accel(page, 'b')
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('ArrowRight')
		await selectForward(page, 5)
		await accel(page, 'i')
		await accel(page, 'u')
		expect(await leave(page)).toBe('un **deux** ++*trois*++')
	})

	test('Marks are written in a fixed order', async ({ page }) => {
		await open(page)
		await page.keyboard.type('mot')
		await selectAll(page)
		await accel(page, 'i')
		await accel(page, 'b')
		await accel(page, 'u')
		expect(await leave(page)).toBe('++***mot***++')
	})

	test('Headings and bullets are written', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Titre')
		await accel(page, 'Alt+1')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Sous-titre')
		await accel(page, 'Alt+3')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Point')
		await accel(page, 'Shift+8')
		expect(await leave(page)).toBe('# Titre\n### Sous-titre\n- Point')
	})

	test('Alignment is written at the start of the paragraph', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Au centre')
		await accel(page, 'Shift+e')
		await page.keyboard.press('Enter')
		await page.keyboard.type('À droite')
		await accel(page, 'Alt+2')
		await accel(page, 'Shift+r')
		await page.keyboard.press('Enter')
		// The new paragraph is a plain one that keeps the alignment: back to the left.
		await accel(page, 'Shift+l')
		await page.keyboard.type('À gauche')
		expect(await leave(page)).toBe('::center:: Au centre\n::right:: ## À droite\nÀ gauche')
	})

	test('Characters of the format typed as text are kept as text', async ({ page }) => {
		const typed = '2 * 3 ++ 4 [x] \\ # - ::fin::'
		await open(page)
		await page.keyboard.type(typed)
		expect(await editorText(page)).toBe(typed)
		await expect(editor(page).locator('strong, em, u, a, h1, ul')).toHaveCount(0)
		expect(await leave(page)).toBe('2 \\* 3 \\+\\+ 4 \\[x\\] \\\\ # - ::fin::')
		// Opened again, the editor shows exactly what was typed, with no formatting.
		await page.keyboard.press('Enter')
		expect(await editorText(page)).toBe(typed)
		await expect(editor(page).locator('strong, em, u, a, h1, ul')).toHaveCount(0)
		await page.keyboard.press('Escape')
		// And the same after the document is saved and opened again.
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes)
		await click(opened, { x: 200, y: 200 })
		await opened.keyboard.press('Enter')
		expect(await editorText(opened)).toBe(typed)
		await expect(editor(opened).locator('strong, em, u, a, h1, ul')).toHaveCount(0)
	})

	test('An empty paragraph is kept', async ({ page }) => {
		await open(page)
		await page.keyboard.type('a')
		await page.keyboard.press('Enter')
		await page.keyboard.press('Enter')
		await page.keyboard.type('b')
		await expect(editor(page).locator('p')).toHaveCount(3)
		expect(await leave(page)).toBe('a\n\nb')
	})

	test('A document may hold any string', async ({ page }) => {
		const odd = '**ouvert, [mal](formé, ++ ::centre:: \\'
		await openWith(page, odd)
		expect(await editorText(page)).toBe(odd)
		await expect(editor(page).locator('strong, em, u, a')).toHaveCount(0)
	})

	test('A line with the left marker is read as left', async ({ page }) => {
		await openWith(page, '::left:: Texte')
		expect(await editorText(page)).toBe('Texte')
		await page.keyboard.type('!')
		expect(await leave(page)).toBe('Texte!')
	})

	test('Markup other than the format is shown as text', async ({ page }) => {
		const markup = '<b>gras</b> <script>x</script> ![i](a.png)'
		const requests: string[] = []
		page.on('request', (r) => requests.push(r.url()))
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, markup)] })
		const drawn = page.getByTestId('text-P')
		await expect(drawn).toHaveText(markup)
		await expect(drawn.locator('b, script, img, strong')).toHaveCount(0)
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editorText(page)).toBe(markup)
		await expect(editor(page).locator('b, script, img, strong')).toHaveCount(0)
		expect(requests.some((u) => u.includes('a.png'))).toBe(false)
	})

	test('Leaving the edit mode fits the box to the stored text', async ({ page }) => {
		// A Governance Crew with an empty label: the user types there and leaves the edit mode.
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 452, h: 44 }],
		})
		await click(page, { x: 150, y: 130 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('C')
		await page.keyboard.type('Management Team')
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		// The document holds the text, the label is drawn in the default area at the size the
		// editor fitted it to, and the box of the label hugs the letters of the stored text.
		const shape = await readShape(page, 'C')
		expect(shape.text).toBe('Management Team')
		const label = page.getByTestId('text-C')
		expect(Number(await label.getAttribute('data-fontsize'))).toBe(
			await fitFor(page, shape.text ?? '', shape.w, shape.h, 'crewGovernance'),
		)
		// The Crew is still the only selected shape: a click on the letters selects its box.
		await click(page, await textPoint(page, 'C'))
		const box = (await textBoxOf(page)).document
		if (!box) throw new Error('no text box is drawn')
		const letters = await lettersOf(page, 'C')
		if (!letters) throw new Error('no label is drawn')
		expect(box.w).toBeLessThan(400)
		expect(box.x).toBeLessThanOrEqual(letters.x + 1)
		expect(box.x + box.w).toBeGreaterThanOrEqual(letters.x + letters.w - 1)
		expect(box.y + box.h).toBeGreaterThanOrEqual(letters.y + letters.h - 1)
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
	})
})

// ---------------------------------------------------------------- Formatting commands and their shortcuts

test.describe('Formatting commands and their shortcuts', () => {
	test('The bold shortcut toggles', async ({ page }) => {
		await open(page)
		await page.keyboard.type('mot')
		await selectAll(page)
		await accel(page, 'b')
		await accel(page, 'b')
		expect(await leave(page)).toBe('mot')
	})

	test('Bold on a mixed selection gives bold to all', async ({ page }) => {
		await openWith(page, 'un **deux**')
		await selectAll(page)
		await accel(page, 'b')
		expect(await leave(page)).toBe('**un deux**')
	})

	test('A mark with a collapsed caret applies to what is typed next', async ({ page }) => {
		await open(page)
		await accel(page, 'i')
		await page.keyboard.type('ab')
		await accel(page, 'i')
		await page.keyboard.type('cd')
		expect(await leave(page)).toBe('*ab*cd')
	})

	test('A heading by shortcut', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Titre')
		await accel(page, 'Alt+2')
		expect(await leave(page)).toBe('## Titre')
	})

	test('The same heading shortcut gives back a paragraph', async ({ page }) => {
		await openWith(page, '## Titre')
		await accel(page, 'Alt+2')
		expect(await leave(page)).toBe('Titre')
	})

	test('A marker typed at the start of a paragraph makes a heading', async ({ page }) => {
		await open(page)
		await page.keyboard.type('# Titre')
		await expect(editor(page).locator('h1')).toHaveText('Titre')
		expect(await editorText(page)).toBe('Titre')
		expect(await leave(page)).toBe('# Titre')
	})

	test('A marker typed in the middle of a line stays text', async ({ page }) => {
		await open(page)
		await page.keyboard.type('a # b')
		expect(await editorText(page)).toBe('a # b')
		await expect(editor(page).locator('h1, h2, h3')).toHaveCount(0)
	})

	test('Inline markers typed stay text', async ({ page }) => {
		await open(page)
		await page.keyboard.type('**gras**')
		expect(await editorText(page)).toBe('**gras**')
		await expect(editor(page).locator('strong')).toHaveCount(0)
	})

	test('A bullet by marker', async ({ page }) => {
		await open(page)
		await page.keyboard.type('- Un')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Deux')
		await page.keyboard.press('Enter')
		await page.keyboard.press('Enter')
		expect(await leave(page)).toBe('- Un\n- Deux\n')
	})

	test('A bullet by shortcut applies to every touched paragraph', async ({ page }) => {
		await openWith(page, 'aaa\nbbb\nccc')
		await page.keyboard.press('ArrowLeft')
		await page.keyboard.press('Shift+ArrowUp')
		await page.keyboard.press('Shift+ArrowUp')
		await expect.poll(async () => ((await selectedText(page)).match(/\n/g) ?? []).length).toBe(2)
		await accel(page, 'Shift+8')
		expect(await leave(page)).toBe('- aaa\n- bbb\n- ccc')
	})

	test('Alignment applies to the paragraphs of the selection', async ({ page }) => {
		await openWith(page, 'aaa\nbbb\nccc')
		await page.keyboard.press('Shift+ArrowUp')
		await expect.poll(async () => ((await selectedText(page)).match(/\n/g) ?? []).length).toBe(1)
		await accel(page, 'Shift+e')
		expect(await leave(page)).toBe('aaa\n::center:: bbb\n::center:: ccc')
	})

	test('Alignment is kept on the next paragraph', async ({ page }) => {
		await open(page)
		await accel(page, 'Shift+e')
		await page.keyboard.type('a')
		await page.keyboard.press('Enter')
		await page.keyboard.type('b')
		expect(await leave(page)).toBe('::center:: a\n::center:: b')
	})

	test('Shift Enter acts as Enter', async ({ page }) => {
		await open(page)
		await page.keyboard.type('a')
		await page.keyboard.press('Shift+Enter')
		await page.keyboard.type('b')
		expect(await leave(page)).toBe('a\nb')
	})
})

// ---------------------------------------------------------------- A formatting toolbar while editing

const toolbar = (page: Page) => page.getByTestId('text-toolbar')
const button = (page: Page, name: string) => page.getByTestId(`toolbar-${name}`)

test.describe('A formatting toolbar while editing', () => {
	test('The toolbar is shown as soon as the post-it opens', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 500, 300, 200, 200, 'Alpha')] })
		await click(page, { x: 600, y: 400 })
		await page.keyboard.press('Enter')
		await expect(toolbar(page)).toBeVisible()
		const bar = await toolbar(page).boundingBox()
		const note = await screenBox(page, 'P')
		expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(note.y + 1)
		// Centered above the post-it.
		expect((bar?.x ?? 0) + (bar?.width ?? 0) / 2).toBeCloseTo(note.x + note.w / 2, 0)
	})

	test('The toolbar stays while the selection changes', async ({ page }) => {
		await openWith(page, 'Alpha')
		await selectBack(page, 5)
		await expect(toolbar(page)).toBeVisible()
		await page.keyboard.press('ArrowRight')
		await expect(toolbar(page)).toBeVisible()
	})

	test('A toolbar button formats the selection', async ({ page }) => {
		await openWith(page, 'Alpha')
		await selectBack(page, 5)
		await button(page, 'bold').click()
		expect(await editingId(page)).toBe('P')
		expect(await leave(page)).toBe('**Alpha**')
	})

	test('A mark button with a collapsed caret formats what is typed next', async ({ page }) => {
		await open(page)
		await button(page, 'bold').click()
		await page.keyboard.type('ab')
		expect(await leave(page)).toBe('**ab**')
	})

	test('A block button with a collapsed caret formats the paragraph', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Titre')
		await button(page, 'h2').click()
		await button(page, 'center').click()
		expect(await leave(page)).toBe('::center:: ## Titre')
	})

	test('A button shows the format at the caret and of the selection', async ({ page }) => {
		await open(page)
		const pressed = async () => (await button(page, 'bold').getAttribute('aria-pressed')) === 'true'
		await accel(page, 'b')
		await page.keyboard.type('Alpha')
		await accel(page, 'b')
		await page.keyboard.type(' beta')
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

	test('The link button needs selected text', async ({ page }) => {
		await openWith(page, 'Alpha beta')
		await expect(button(page, 'link')).toBeDisabled()
		await selectBack(page, 4)
		await expect(button(page, 'link')).toBeEnabled()
	})

	test('The toolbar has the same size at every zoom', async ({ page }) => {
		await openWith(page, 'Alpha')
		const first = await toolbar(page).boundingBox()
		await page.keyboard.press('Escape')
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Alpha')] })
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		const second = await toolbar(page).boundingBox()
		expect(second?.width).toBeCloseTo(first?.width ?? 0, 0)
		expect(second?.height).toBeCloseTo(first?.height ?? 0, 0)
		const board = await page.getByTestId('board').boundingBox()
		expect(second?.x).toBeGreaterThanOrEqual(board?.x ?? 0)
		expect((second?.x ?? 0) + (second?.width ?? 0)).toBeLessThanOrEqual(
			(board?.x ?? 0) + (board?.width ?? 0),
		)
	})

	test('The toolbar stays inside the board', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 0, 200, 200, 'Alpha')] })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await click(page, { x: 200, y: 100 })
		await page.keyboard.press('Enter')
		const bar = await toolbar(page).boundingBox()
		const note = await screenBox(page, 'P')
		const board = await page.getByTestId('board').boundingBox()
		expect(bar?.y).toBeGreaterThanOrEqual(note.y + note.h - 1)
		expect(bar?.y).toBeGreaterThanOrEqual(board?.y ?? 0)
		expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(
			(board?.y ?? 0) + (board?.height ?? 0),
		)
	})

	test('The toolbar follows the post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 500, 300, 200, 200, 'Alpha')] })
		await click(page, { x: 600, y: 400 })
		await page.keyboard.press('Enter')
		const before = await toolbar(page).boundingBox()
		await wheel(page, { x: 600, y: 500 }, { x: 40 })
		const after = await toolbar(page).boundingBox()
		expect((before?.x ?? 0) - (after?.x ?? 0)).toBeCloseTo(40, 0)
		expect(after?.y).toBeCloseTo(before?.y ?? 0, 0)
	})

	test('The toolbar closes with the edit mode', async ({ page }) => {
		await openWith(page, 'Alpha')
		await expect(toolbar(page)).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(toolbar(page)).toHaveCount(0)
	})
})

// ---------------------------------------------------------------- Links

const linkInput = (page: Page) => page.getByTestId('toolbar-link-input')

/**
 * Watches what the page opens outside itself, without reaching the network. `addresses()` gives
 * the addresses once the pages opened have loaded (a popup first reports a blank address).
 */
async function watchPopups(page: Page): Promise<{ addresses: () => Promise<string[]> }> {
	const opened: string[] = []
	const loading: Promise<void>[] = []
	await page
		.context()
		.route(/^https?:\/\/(?!localhost)/, (route) =>
			route.fulfill({ contentType: 'text/html', body: '<title>outside</title>' }),
		)
	page.on('popup', (popup) => {
		loading.push(
			popup
				.waitForLoadState('domcontentloaded')
				.catch(() => undefined)
				.then(() => {
					opened.push(popup.url())
				}),
		)
	})
	return {
		addresses: async () => {
			await page.waitForTimeout(400)
			await Promise.all(loading)
			return opened
		},
	}
}

test.describe('Links', () => {
	test('A link is created', async ({ page }) => {
		await openWith(page, 'unFIX')
		await selectBack(page, 5)
		await button(page, 'link').click()
		await linkInput(page).fill('https://unfix.com')
		await linkInput(page).press('Enter')
		expect(await leave(page)).toBe('[unFIX](https://unfix.com)')
	})

	test('An address with no scheme is completed', async ({ page }) => {
		await openWith(page, 'site')
		await selectBack(page, 4)
		await button(page, 'link').click()
		await linkInput(page).fill('exemple.org')
		await linkInput(page).press('Enter')
		expect(await leave(page)).toBe('[site](https://exemple.org)')
	})

	test('An unsafe address is refused', async ({ page }) => {
		await openWith(page, 'x')
		await selectBack(page, 1)
		await button(page, 'link').click()
		await linkInput(page).fill('javascript:alert(1)')
		await linkInput(page).press('Enter')
		await expect(linkInput(page)).toBeVisible()
		await linkInput(page).press('Escape')
		await expect(editor(page).locator('a')).toHaveCount(0)
		expect(await leave(page)).toBe('x')
	})

	test('An empty address removes the link', async ({ page }) => {
		await openWith(page, '[unFIX](https://unfix.com)')
		await selectBack(page, 5)
		await button(page, 'link').click()
		await expect(linkInput(page)).toHaveValue('https://unfix.com')
		await linkInput(page).fill('')
		await linkInput(page).press('Enter')
		expect(await leave(page)).toBe('unFIX')
	})

	test('Escape closes the field only', async ({ page }) => {
		await openWith(page, 'Alpha')
		await selectBack(page, 5)
		const before = await editorSelection(page)
		await button(page, 'link').click()
		await expect(linkInput(page)).toBeVisible()
		await linkInput(page).press('Escape')
		await expect(linkInput(page)).toHaveCount(0)
		expect(await editingId(page)).toBe('P')
		expect(await editorSelection(page)).toEqual(before)
	})

	test('A link opens with the accelerator key', async ({ page }) => {
		const opened = await watchPopups(page)
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, '[unFIX](https://unfix.com)')] })
		await page
			.getByTestId('text-P')
			.locator('a')
			.click({ modifiers: [await modifier(page)] })
		expect(await opened.addresses()).toEqual(['https://unfix.com/'])
	})

	test('A plain click does not open the link', async ({ page }) => {
		const opened = await watchPopups(page)
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, '[unFIX](https://unfix.com)')] })
		await page.getByTestId('text-P').locator('a').click()
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await opened.addresses()).toEqual([])
	})

	test('A link of an unsafe scheme in a document is plain text', async ({ page }) => {
		const opened = await watchPopups(page)
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, '[clic](javascript:alert(1))')] })
		await expect(page.getByTestId('text-P')).toHaveText('clic')
		await expect(page.getByTestId('text-P').locator('a')).toHaveCount(0)
		const box = await page.getByTestId('text-P').locator('p').boundingBox()
		if (!box) throw new Error('no text')
		await page.keyboard.down(await modifier(page))
		await page.mouse.click(box.x + 8, box.y + box.height / 2)
		await page.keyboard.up(await modifier(page))
		expect(await opened.addresses()).toEqual([])
	})

	test('A link is shown as a link', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200, 'texte [unFIX](https://unfix.com)')],
		})
		const style = (selector: string) =>
			page.evaluate((sel) => {
				const a = document.querySelector(`${sel} a`)
				const p = document.querySelector(`${sel} p`)
				if (!a || !p) return null
				return {
					underline: getComputedStyle(a).textDecorationLine.includes('underline'),
					differs: getComputedStyle(a).color !== getComputedStyle(p).color,
					color: getComputedStyle(a).color,
				}
			}, selector)
		// The Blue strong tone of the shared palette, #0470a5 (change `text-marks`).
		const shown = { underline: true, differs: true, color: 'rgb(4, 112, 165)' }
		expect(await style('[data-testid="text-P"]')).toEqual(shown)
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await style('[data-testid="text-editor-input"]')).toEqual(shown)
	})
})

test.describe('A turned text is edited in place', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Alpha' })] })
		// The selection press is taken away from the point the test double clicks: two presses within
		// the 450 ms of a double click at the same point would open the text on the first of them.
		await click(page, { x: 340, y: 310 })
		await rotateTo(page, 'T', 30)
	})

	test('A turned text is edited in place', async ({ page }) => {
		// The caret starts at the end of the text: a double click opens it, as for an upright one.
		const at = await toScreen(page, { x: 400, y: 310 })
		await page.mouse.dblclick(at.x, at.y)
		await expect(page.getByTestId('text-editor-input')).toHaveCount(1)
		expect(await editingId(page)).toBe('T')
		await page.keyboard.type('Beta')
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'T')).text).toBe('AlphaBeta')
		expect((await readShape(page, 'T')).angle ?? 0).toBeCloseTo(30, 2)
		// The drawn font size is the one the same box gives upright.
		expect(await page.getByTestId('text-T').getAttribute('data-fontsize')).not.toBeNull()
		const size = Number(await page.getByTestId('text-T').getAttribute('data-fontsize'))
		const upright = await fitFor(page, 'AlphaBeta', 200, 20.8, 'text', undefined)
		expect(size).toBeCloseTo(upright ?? Number.NaN, 0)
	})

	test('The formatting toolbar follows a turned text', async ({ page }) => {
		const at = await toScreen(page, { x: 400, y: 310 })
		await page.mouse.dblclick(at.x, at.y)
		await expect(page.getByTestId('text-editor-input')).toHaveCount(1)
		await expect(toolbar(page)).toBeVisible()
		const bounds = await turnedBounds(page, 'T')
		const top = await toScreen(page, { x: bounds.x, y: bounds.y })
		const bar = await toolbar(page).boundingBox()
		expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(top.y - 12 + 1)
		expect(bar?.y ?? 0).toBeGreaterThanOrEqual(0)
	})
})

test.describe('The free text uses the formatting of a post-it', () => {
	/** A free text holding `text`, selected and opened for editing at the end of its text. */
	async function openFree(page: Page, text = '', x = 100): Promise<void> {
		await seed(page, { shapes: [freeText('T', x, 100, text === '' ? {} : { text })] })
		await click(page, { x: x + 100, y: 110 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('T')
	}

	const leaveFree = async (page: Page): Promise<string | undefined> => {
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		return (await readShape(page, 'T')).text
	}

	test('The bold shortcut works in a free text', async ({ page }) => {
		await openFree(page)
		await page.keyboard.type('un deux')
		await selectBack(page, 4)
		await accel(page, 'b')
		expect(await leaveFree(page)).toBe('un **deux**')
		await expect(page.getByTestId('text-T').locator('strong')).toHaveText('deux')
	})

	test('A heading marker works in a free text', async ({ page }) => {
		await openFree(page)
		await page.keyboard.type('# Titre')
		expect(await leaveFree(page)).toBe('# Titre')
		await expect(page.getByTestId('text-T').locator('h1')).toHaveText('Titre')
	})

	test('The toolbar formats a free text', async ({ page }) => {
		await openFree(page, 'Alpha')
		await selectBack(page, 5)
		await button(page, 'bold').click()
		expect(await editingId(page)).toBe('T')
		expect(await leaveFree(page)).toBe('**Alpha**')
	})

	test('The formatting toolbar is anchored to a free text', async ({ page }) => {
		// Far enough from the left edge for the toolbar to fit centered above the text whatever the
		// width the fonts of the machine give it (it stays inside the board otherwise).
		await openFree(page, 'Alpha', 300)
		await expect(toolbar(page)).toBeVisible()
		const first = await toolbar(page).boundingBox()
		const box = await screenBox(page, 'T')
		expect((first?.y ?? 0) + (first?.height ?? 0)).toBeLessThanOrEqual(box.y + 1)
		// Centered above the free text, within the rounding of the drawing.
		expect(
			Math.abs((first?.x ?? 0) + (first?.width ?? 0) / 2 - (box.x + box.w / 2)),
		).toBeLessThanOrEqual(2)
		// Same size on the screen at 200 % zoom.
		await page.keyboard.press('Escape')
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Alpha' })] })
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		await click(page, { x: 200, y: 110 })
		await page.keyboard.press('Enter')
		const second = await toolbar(page).boundingBox()
		expect(second?.width).toBeCloseTo(first?.width ?? 0, 0)
		expect(second?.height).toBeCloseTo(first?.height ?? 0, 0)
		const zoomed = await screenBox(page, 'T')
		expect(
			Math.abs((second?.x ?? 0) + (second?.width ?? 0) / 2 - (zoomed.x + zoomed.w / 2)),
		).toBeLessThanOrEqual(2)
	})

	test('An address with no scheme is completed in a free text', async ({ page }) => {
		await openFree(page, 'site')
		await selectBack(page, 4)
		await button(page, 'link').click()
		const input = page.getByTestId('toolbar-link-input')
		await input.fill('exemple.org')
		await input.press('Enter')
		expect(await leaveFree(page)).toBe('[site](https://exemple.org)')
	})

	test('Escape leaves a free text and keeps its text', async ({ page }) => {
		await openFree(page)
		await page.keyboard.type('Plan')
		expect(await leaveFree(page)).toBe('Plan')
		expect(await selectedIds(page)).toEqual(['T'])
	})
})

// ---------------------------------------------- the first group: font and text colour

/** Chooses a font in the first group of the text toolbar. */
async function chooseFont(page: Page, key: string): Promise<void> {
	await page.getByTestId('text-font').click()
	await page.getByTestId(`font-${key}`).click()
}

/** Chooses a text colour in the first group of the text toolbar. */
async function chooseTextColor(page: Page, hex: string): Promise<void> {
	await page.getByTestId('text-color').click()
	await page.getByTestId(`color-${hex}`).click()
}

/** The first family of a computed `font-family`. */
function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

test.describe('A formatting toolbar while editing', () => {
	test('The text toolbar holds the font and the text color', async ({ page }) => {
		await open(page)
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? '').filter(Boolean))
		// Then the text size control, before the marks (change text-size).
		expect(ids.slice(0, 5)).toEqual([
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
		])
		expect(ids[5]).toBe('toolbar-bold')
	})

	test('The formatting toolbar keeps its size when a palette opens', async ({ page }) => {
		// Enough room above the toolbar for the palette, as the scenario says it is shown above.
		await seed(page, { shapes: [postIt('P', 400, 300, 200, 200)] })
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Plan')
		const before = await toolbar(page).boundingBox()
		await page.getByTestId('text-font').click()
		await expect(page.getByTestId('font-palette')).toBeVisible()
		const bar = await toolbar(page).boundingBox()
		expect(bar).toEqual(before)
		const palette = await page.getByTestId('font-palette').boundingBox()
		if (!palette || !bar) throw new Error('the toolbar or the font palette is not drawn')
		expect(Math.abs(palette.y + palette.height - (bar.y - 8))).toBeLessThanOrEqual(1)
		expect(await editingId(page)).toBe('P')
	})

	test('Escape closes the palette and keeps the text open', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Plan')
		await page.getByTestId('text-color').click()
		await expect(page.getByTestId('color-palette')).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('color-palette')).toHaveCount(0)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
	})

	test('A font chosen while editing shows at once', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Plan')
		await chooseFont(page, 'caveat')
		expect(firstFamily(await fontFamilyOfEditor(page))).toBe('Caveat')
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
	})

	test('A text color chosen while editing shows at once', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Plan')
		await chooseTextColor(page, '6c3faf')
		expect(await textColorOfEditor(page)).toBe('rgb(108, 63, 175)')
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
	})

	test('A style choice keeps the selection', async ({ page }) => {
		await open(page)
		await page.keyboard.type('Plan')
		// The text toolbar pressed before this one kept the selection; select all of "Plan".
		await page.keyboard.press(`${await modifier(page)}+a`)
		const before = await editorSelection(page)
		expect(before?.text).toBe('Plan')
		await chooseFont(page, 'lora')
		expect(await editorSelection(page)).toEqual(before)
		await expect(toolbar(page)).toBeVisible()
		expect(firstFamily(await fontFamilyOfEditor(page))).toBe('Lora')
	})
})

// ------------------------------------ the description of the document (document-properties)

test.describe('The description of the document uses the formatting of a text', () => {
	test('The description is stored in the format of a text', async ({ page }) => {
		await openProperties(page)
		await typeDescription(page, 'Plan')
		await page.keyboard.press(`${await modifier(page)}+a`)
		await accel(page, 'b')
		await applyProperties(page)
		const saved = readTtufx((await saveFile(page)).bytes)
		expect(saved.document.description).toBe('**Plan**')
	})

	test('A marker typed at the start of a description paragraph makes a heading', async ({
		page,
	}) => {
		await openProperties(page)
		await typeDescription(page, '# Plan')
		await expect(propertiesDescription(page).locator('h1')).toHaveText('Plan')
		await applyProperties(page)
		const saved = readTtufx((await saveFile(page)).bytes)
		// The `# ` typed is the marker of the format, not part of the letters of the description.
		expect(saved.document.description).toBe('# Plan')
	})

	test('A bullet by marker works in the description', async ({ page }) => {
		await openProperties(page)
		await typeDescription(page, '- Un')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Deux')
		await page.keyboard.press('Enter')
		await page.keyboard.press('Enter')
		await applyProperties(page)
		const saved = readTtufx((await saveFile(page)).bytes)
		expect(saved.document.description).toBe('- Un\n- Deux\n')
	})

	test('An unsafe address is refused in the description', async ({ page }) => {
		await openProperties(page)
		await typeDescription(page, 'x')
		await page.keyboard.press('Shift+ArrowLeft')
		await propertiesFormat(page, 'link').click()
		await propertiesLinkInput(page).fill('javascript:alert(1)')
		await propertiesLinkInput(page).press('Enter')
		// The field stays open, and the dialog with it: nothing is applied.
		await expect(propertiesLinkInput(page)).toBeVisible()
		await expect(propertiesDialog(page)).toBeVisible()
		await expect(propertiesDescription(page).locator('a')).toHaveCount(0)
		await propertiesLinkInput(page).press('Escape')
		await applyProperties(page)
		expect((await readDocument(page)).description).toBe('x')
	})

	test('The description of a file is written back unchanged', async ({ page }) => {
		const description = 'un **deux** ++**trois**++'
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [], description } }),
			'plan.ttufx',
		)
		await openProperties(opened)
		await applyProperties(opened)
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect(saved.document.description).toBe(description)
	})
})

// ------------------------------------------ the vertical alignment of a label (text-vertical-align)

test.describe('The formatting toolbar offers the vertical alignment of a label', () => {
	/** The kinds that offer the choice, each seeded alone with a label and the point that selects it. */
	const LABELS = [
		{
			name: 'a Governance Crew',
			shape: { id: 'L', kind: 'crewGovernance', x: 300, y: 300, w: 452, h: 44, text: 'Ops' },
			at: { x: 350, y: 322 },
		},
		{
			name: 'a Regional Forum',
			shape: { id: 'L', kind: 'forumRegional', x: 300, y: 200, w: 143, h: 226, text: 'Plan' },
			at: { x: 370, y: 300 },
		},
		{
			name: 'a Turf',
			shape: {
				id: 'L',
				kind: 'turfTeamOfTeams',
				x: 300,
				y: 300,
				w: 594,
				h: 112,
				text: 'Field',
			},
			at: { x: 400, y: 380 },
		},
		{
			name: 'a Strongly Aligned Base',
			shape: {
				id: 'L',
				kind: 'baseStronglyAligned',
				x: 300,
				y: 200,
				w: 416,
				h: 400,
				text: 'Payments',
			},
			at: { x: 500, y: 420 },
		},
	] as const

	/** Seeds one shape, selects it and opens its label. */
	async function openLabel(
		page: Page,
		shape: Record<string, unknown>,
		at: { x: number; y: number },
	): Promise<void> {
		await seed(page, { shapes: [shape as never] })
		await click(page, at)
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe((shape as { id: string }).id)
		await expect(toolbar(page)).toBeVisible()
	}

	test('The control is shown for a Crew, a Forum, a Turf and a Base', async ({ page }) => {
		for (const { shape, at } of LABELS) {
			await openLabel(page, shape, at)
			await expect(valignGroup(page)).toBeVisible()
			await expect(valignGroup(page)).toHaveAttribute('role', 'group')
			await expect(valignGroup(page)).toHaveAccessibleName('Vertical alignment')
			for (const value of VALIGNS) await expect(valignButton(page, value)).toBeVisible()
			// After the buttons that align left, center and right.
			const right = await button(page, 'right').boundingBox()
			const group = await valignGroup(page).boundingBox()
			expect(group?.x ?? 0).toBeGreaterThan((right?.x ?? 0) + (right?.width ?? 0) - 1)
			await page.keyboard.press('Escape')
		}
	})

	test('The control is not shown for a Post-it or a free text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Note')] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		await expect(toolbar(page)).toBeVisible()
		await expect(valignGroup(page)).toHaveCount(0)
		await page.keyboard.press('Escape')
		await seed(page, { shapes: [freeText('X', 100, 100, { text: 'Free' })] })
		await click(page, { x: 150, y: 110 })
		await page.keyboard.press('Enter')
		await expect(toolbar(page)).toBeVisible()
		await expect(valignGroup(page)).toHaveCount(0)
	})

	test('The control is not shown for the name of an avatar or a marker', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'V',
					kind: 'avatar',
					x: 300,
					y: 300,
					w: 40,
					h: 40,
					avatar: { face: 'grinning-face' },
					text: 'Alice',
				},
			],
		})
		await click(page, { x: 320, y: 320 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('V')
		await expect(toolbar(page)).toBeVisible()
		await expect(valignGroup(page)).toHaveCount(0)
		await page.keyboard.press('Escape')
		await seed(page, {
			shapes: [
				{ id: 'M', kind: 'baseStronglyAligned', x: 300, y: 300, w: 64, h: 64, text: 'Sales' },
			],
		})
		await click(page, { x: 332, y: 332 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('M')
		await expect(toolbar(page)).toBeVisible()
		await expect(valignGroup(page)).toHaveCount(0)
	})

	test('The top button is pressed by default', async ({ page }) => {
		const { shape, at } = LABELS[2]
		await openLabel(page, shape, at)
		expect(await pressedValigns(page)).toEqual(['top'])
		await expect(valignButton(page, 'top')).toHaveAttribute('aria-pressed', 'true')
		await expect(valignButton(page, 'middle')).toHaveAttribute('aria-pressed', 'false')
		await expect(valignButton(page, 'bottom')).toHaveAttribute('aria-pressed', 'false')
	})

	test('A button gives the alignment and keeps the edit', async ({ page }) => {
		const { shape, at } = LABELS[2]
		await openLabel(page, shape, at)
		const top = (await labelGaps(page, 'L')).top
		for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowLeft')
		await expect.poll(async () => (await editorSelection(page))?.text).toBe('Field')
		await valignButton(page, 'bottom').click()
		expect(await pressedValigns(page)).toEqual(['bottom'])
		const gaps = await labelGaps(page, 'L')
		expect(gaps.bottom).toBeLessThan(gaps.top)
		expect(Math.abs(gaps.bottom - top)).toBeLessThanOrEqual(1)
		expect((await editorSelection(page))?.text).toBe('Field')
		expect(await editingId(page)).toBe('L')
		expect(await editorText(page)).toBe('Field')
	})

	test('One press changes the pressed button', async ({ page }) => {
		const { shape, at } = LABELS[2]
		await openLabel(page, shape, at)
		for (const value of ['middle', 'bottom', 'top'] as const) {
			await valignButton(page, value).click()
			expect(await pressedValigns(page)).toEqual([value])
		}
	})

	test('The toolbar keeps its place', async ({ page }) => {
		const { shape, at } = LABELS[3]
		await openLabel(page, shape, at)
		const before = await toolbar(page).boundingBox()
		await valignButton(page, 'bottom').click()
		expect(await pressedValigns(page)).toEqual(['bottom'])
		expect(await toolbar(page).boundingBox()).toEqual(before)
	})

	test('The alignment is kept when the label is opened again', async ({ page }) => {
		const { shape, at } = LABELS[0]
		await openLabel(page, shape, at)
		await valignButton(page, 'middle').click()
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('L')
		expect(await pressedValigns(page)).toEqual(['middle'])
	})

	test('The buttons are operated with the keyboard', async ({ page }) => {
		const { shape, at } = LABELS[2]
		await openLabel(page, shape, at)
		for (let i = 0; i < 300; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'text-valign-bottom') break
			await page.keyboard.press('Tab')
		}
		expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe(
			'text-valign-bottom',
		)
		await page.keyboard.press('Enter')
		expect(await pressedValigns(page)).toEqual(['bottom'])
		const gaps = await labelGaps(page, 'L')
		expect(gaps.bottom).toBeLessThan(gaps.top)
		expect(await editingId(page)).toBe('L')
	})

	test('A choice made while editing shows at once', async ({ page }) => {
		await openLabel(page, { ...LABELS[2].shape, text: 'Payments' }, LABELS[2].at)
		const frame = await labelFrame(page, 'L')
		const top = await editorLetters(page)
		await valignButton(page, 'bottom').click()
		const bottom = await editorLetters(page)
		if (!top || !bottom) throw new Error('no editor letters')
		// The text in the editor is already at the bottom of the default area.
		expect(bottom.y).toBeGreaterThan(top.y + 20)
		expect(frame.y + frame.h - (bottom.y + bottom.h)).toBeLessThan(12)
		expect(await editingId(page)).toBe('L')
		expect(await editorText(page)).toBe('Payments')
	})

	test('The description of the document has no vertical alignment', async ({ page }) => {
		await openProperties(page)
		await expect(propertiesDescription(page)).toBeVisible()
		await expect(valignGroup(page)).toHaveCount(0)
		await expect(page.getByTestId('properties-left')).toBeVisible()
	})
})

/** The computed font size of the open editor, in pixels. */
async function editorFontSize(page: Page): Promise<number> {
	return page
		.getByTestId('text-editor-input')
		.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize))
}

test.describe('A formatting toolbar while editing', () => {
	test('The text toolbar holds the size control after the text color', async ({ page }) => {
		await openWith(page, 'Plan')
		await expect(toolbar(page)).toBeVisible()
		const order = await toolbar(page).evaluate((el) =>
			Array.from(
				el.querySelectorAll(
					'[data-testid="text-font"], [data-testid="text-color"], [data-testid="text-size"], [data-testid="toolbar-bold"]',
				),
			).map((n) => n.getAttribute('data-testid')),
		)
		expect(order).toEqual(['text-font', 'text-color', 'text-size', 'toolbar-bold'])
	})

	test('Enter in the size field keeps the text open', async ({ page }) => {
		await openWith(page, 'Plan')
		await selectBack(page, 4)
		const input = toolbar(page).getByTestId('text-size-input')
		await input.fill('30')
		await input.press('Enter')
		await expect.poll(() => editorFontSize(page)).toBe(30)
		expect(await editingId(page)).toBe('P')
		expect(await selectedText(page)).toBe('Plan')
		expect(await editorText(page)).toBe('Plan')
		expect((await readShape(page, 'P')).fontSize).toBe(30)
	})

	test('Escape in the size field keeps the text open', async ({ page }) => {
		await openWith(page, 'Plan')
		const input = toolbar(page).getByTestId('text-size-input')
		await input.fill('30')
		await input.press('Escape')
		expect(await editingId(page)).toBe('P')
		expect((await readShape(page, 'P')).fontSize).toBeUndefined()
		expect(await editorText(page)).toBe('Plan')
	})
})
