import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	avatar,
	base,
	click,
	connector,
	editingId,
	fontFamilyOf,
	fontSizeOf,
	freeText,
	openEditor,
	postIt,
	readDocument,
	readHistory,
	readShape,
	rect,
	seed,
	selectedIds,
	star,
	toScreen,
} from './helpers'

/**
 * Spec `text-style`, change `text-size`: the imposed text size of an element. Sizes are seeded in
 * the document through the hook until the control exists, then chosen through the UI.
 */

const GOVERNANCE_CREW = 'crewGovernance'

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** A Base A at (100, 100) of 600 by 400 that holds a Governance Crew C labelled `text`. */
function crewWorld(text: string, extra: Partial<Shape> = {}): Shape[] {
	return [
		base('A', 100, 100, 600, 400, { kind: 'baseStronglyAligned' }),
		{
			id: 'C',
			kind: GOVERNANCE_CREW,
			parent: 'A',
			x: 150,
			y: 200,
			w: 303,
			h: 44,
			text,
			...extra,
		},
	]
}

/** Opens the text of a shape with a double click on its centre. */
async function openText(page: Page, id: string): Promise<void> {
	const s = await readShape(page, id)
	const at = await toScreen(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
	await page.mouse.dblclick(at.x, at.y)
	await expect.poll(() => editingId(page)).toBe(id)
}

/** The computed font size of the open editor, in pixels. */
async function editorFontSize(page: Page): Promise<number> {
	return page
		.getByTestId('text-editor-input')
		.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize))
}

/** The computed font sizes of the first heading 1, heading 2 and paragraph of a drawn text. */
async function blockSizes(page: Page, id: string): Promise<number[]> {
	return page.getByTestId(`text-${id}`).evaluate((el) =>
		['h1', 'h2', 'p'].map((tag) => {
			const node = el.querySelector(tag)
			return node ? Number.parseFloat(getComputedStyle(node).fontSize) : 0
		}),
	)
}

test.describe('With no imposed size every text keeps its size of today', () => {
	test('An unFIX label is fitted as before', async ({ page }) => {
		await seed(page, { shapes: crewWorld('Ops') })
		expect(await fontSizeOf(page, 'C')).toBe(14)
		expect((await readShape(page, 'C')).fontSize).toBeUndefined()
	})

	test('The name of an avatar is drawn at 8 as before', async ({ page }) => {
		await seed(page, { shapes: [avatar('V', 300, 300, { text: 'Alice' })] })
		expect(await fontSizeOf(page, 'V')).toBe(8)
		expect((await readShape(page, 'V')).fontSize).toBeUndefined()
	})

	test('The name of a Base marker is drawn at 8 as before', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...base('K', 300, 300, 64, 64, { kind: 'baseStronglyAligned' }), text: 'Sales' }],
		})
		expect(await fontSizeOf(page, 'K')).toBe(8)
		expect((await readShape(page, 'K')).fontSize).toBeUndefined()
	})

	test('The label of a free shape is fitted as before', async ({ page }) => {
		await seed(page, { shapes: [{ ...rect('R', 300, 300), text: 'Go' }] })
		expect(await fontSizeOf(page, 'R')).toBe(16)
		expect((await readShape(page, 'R')).fontSize).toBeUndefined()
	})

	test('An empty Post-it is drawn at 72 as before', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		expect(await fontSizeOf(page, 'P')).toBe(72)
		expect((await readShape(page, 'P')).fontSize).toBeUndefined()
	})

	test('A free text is drawn at 16 as before', async ({ page }) => {
		await seed(page, { shapes: [freeText('X', 300, 300, { text: 'Plan' })] })
		expect(await fontSizeOf(page, 'X')).toBe(16)
		expect((await readShape(page, 'X')).fontSize).toBeUndefined()
	})

	test('The label of a connector is drawn at 14 as before', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...connector('k', { x: 200, y: 150 }, { x: 460, y: 150 }, 'straight'), text: 'Yes' },
			],
		})
		expect(await fontSizeOf(page, 'k')).toBe(14)
		expect((await readShape(page, 'k')).fontSize).toBeUndefined()
	})
})

test.describe('An imposed text size is fixed and never fitted', () => {
	test('An imposed size does not change with the text', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 300, 200, 200, 200, 'Plan'), fontSize: 24 }] })
		expect(await fontSizeOf(page, 'P')).toBe(24)
		await openText(page, 'P')
		await page.keyboard.press('End')
		for (const word of ['one', 'two', 'three']) {
			await page.keyboard.press('Enter')
			await page.keyboard.type(word)
		}
		expect(await editorFontSize(page)).toBe(24)
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		expect(await fontSizeOf(page, 'P')).toBe(24)
		expect((await readShape(page, 'P')).fontSize).toBe(24)
	})

	test('An imposed size does not change with the box', async ({ page }) => {
		await seed(page, { shapes: [{ ...rect('R', 300, 300), text: 'Go', fontSize: 20 }] })
		expect(await fontSizeOf(page, 'R')).toBe(20)
		// Twice the width and the height: the fit of a rectangle would give it a larger size.
		await seed(page, {
			shapes: [{ ...rect('R', 300, 300, 320, 200), text: 'Go', fontSize: 20 }],
		})
		expect(await fontSizeOf(page, 'R')).toBe(20)
	})

	test('A smaller size leaves room in the box', async ({ page }) => {
		await seed(page, {
			shapes: crewWorld('Payments', { kind: 'crewBar', fontSize: 10 }),
		})
		expect(await fontSizeOf(page, 'C')).toBe(10)
		const crew = await readShape(page, 'C')
		expect([crew.w, crew.h]).toEqual([303, 44])
	})

	test('The headings stay relative to the imposed size', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 300, 200, 400, 400, '# Title\n## Part\nBody'), fontSize: 20 }],
		})
		expect(await blockSizes(page, 'P')).toEqual([40, 30, 20])
	})

	test('A font change keeps the imposed size', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 300, 200, 200, 200, 'Plan'), fontSize: 24, font: 'caveat' }],
		})
		await expect
			.poll(async () => (await fontFamilyOf(page, 'P'))?.split(',')[0]?.replace(/["']/g, ''))
			.toBe('Caveat')
		expect(await fontSizeOf(page, 'P')).toBe(24)
	})
})

test.describe('The effective text size of an element follows one rule', () => {
	test('The board, the editor and the export draw the same size', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 300, 200, 200, 200, 'Plan'), fontSize: 24 }] })
		expect(await fontSizeOf(page, 'P')).toBe(24)
		await openText(page, 'P')
		expect(await editorFontSize(page)).toBe(24)
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		expect(await fontSizeOf(page, 'P')).toBe(24)
		await click(page, { x: 900, y: 600 })
		expect(await selectedIds(page)).toEqual([])
	})
})

const control = (page: Page) => page.getByTestId('text-size')
const field = (page: Page) => page.getByTestId('text-size-input')
const minus = (page: Page) => page.getByTestId('text-size-minus')
const plus = (page: Page) => page.getByTestId('text-size-plus')
const auto = (page: Page) => page.getByTestId('text-size-auto')

/** Seeds one Post-it P at (300, 200), 200 by 200, with a text and a size, and selects it. */
async function selectedPostIt(page: Page, text?: string, fontSize?: number): Promise<void> {
	const p = postIt('P', 300, 200, 200, 200, text)
	await seed(page, { shapes: [fontSize === undefined ? p : { ...p, fontSize }] })
	await click(page, { x: 400, y: 300 })
	expect(await selectedIds(page)).toEqual(['P'])
	await expect(field(page)).toBeVisible()
}

async function typeSize(page: Page, value: string, key = 'Enter'): Promise<void> {
	await field(page).fill(value)
	await field(page).press(key)
}

const sizeOf = async (page: Page, id = 'P') => (await readShape(page, id)).fontSize

test.describe('The text size is chosen with minus, a field, plus and Auto', () => {
	test('The field shows the imposed size', async ({ page }) => {
		await selectedPostIt(page, 'Plan', 24)
		await expect(field(page)).toHaveValue('24')
		await expect(auto(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('The placeholder shows the effective size', async ({ page }) => {
		await selectedPostIt(page)
		await expect(field(page)).toHaveValue('')
		await expect(field(page)).toHaveAttribute('placeholder', '72')
		await expect(auto(page)).toHaveAttribute('aria-pressed', 'true')
	})

	test('A typed size is applied when the field loses the focus', async ({ page }) => {
		await selectedPostIt(page, 'Plan')
		await typeSize(page, '30', 'Tab')
		await expect.poll(() => sizeOf(page)).toBe(30)
	})

	test('A typed size is brought back within the bounds', async ({ page }) => {
		await selectedPostIt(page, 'Plan')
		for (const [typed, held] of [
			['300', 200],
			['2', 6],
			['12.6', 13],
		] as const) {
			await typeSize(page, typed)
			await expect.poll(() => sizeOf(page)).toBe(held)
			await expect(field(page)).toHaveValue(String(held))
		}
	})

	test('A text that is not a number changes nothing', async ({ page }) => {
		await selectedPostIt(page, 'Plan', 24)
		const before = await readHistory(page)
		await typeSize(page, '')
		await expect(field(page)).toHaveValue('24')
		await typeSize(page, 'abc')
		await expect(field(page)).toHaveValue('24')
		expect(await sizeOf(page)).toBe(24)
		expect(await readHistory(page)).toEqual(before)
	})

	test('Escape cancels the typing', async ({ page }) => {
		await selectedPostIt(page, 'Plan', 24)
		const before = await readHistory(page)
		await field(page).fill('40')
		await field(page).press('Escape')
		await expect(field(page)).toHaveValue('24')
		expect(await sizeOf(page)).toBe(24)
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await readHistory(page)).toEqual(before)
	})

	test('Plus and minus step by one', async ({ page }) => {
		await selectedPostIt(page, 'Plan', 24)
		await plus(page).click()
		await expect(field(page)).toHaveValue('25')
		await plus(page).click()
		await expect(field(page)).toHaveValue('26')
		expect(await sizeOf(page)).toBe(26)
		await minus(page).click()
		await expect(field(page)).toHaveValue('25')
		expect(await sizeOf(page)).toBe(25)
	})

	test('Minus starts from the placeholder', async ({ page }) => {
		await selectedPostIt(page)
		await minus(page).click()
		await expect.poll(() => sizeOf(page)).toBe(71)
		await expect(field(page)).toHaveValue('71')
	})

	test('Plus stops at 200', async ({ page }) => {
		await selectedPostIt(page, 'Plan', 199)
		await plus(page).click()
		await expect.poll(() => sizeOf(page)).toBe(200)
		await expect(plus(page)).toBeDisabled()
		const before = await readHistory(page)
		await plus(page).click({ force: true })
		expect(await sizeOf(page)).toBe(200)
		expect(await readHistory(page)).toEqual(before)
	})

	test('Minus stops at 6', async ({ page }) => {
		await selectedPostIt(page, 'Plan', 7)
		await minus(page).click()
		await expect.poll(() => sizeOf(page)).toBe(6)
		await expect(minus(page)).toBeDisabled()
		const before = await readHistory(page)
		await minus(page).click({ force: true })
		expect(await sizeOf(page)).toBe(6)
		expect(await readHistory(page)).toEqual(before)
	})

	test('Auto goes back to the fit', async ({ page }) => {
		await selectedPostIt(page, 'Plan', 24)
		await auto(page).click()
		await expect.poll(() => sizeOf(page)).toBeUndefined()
		const fitted = await fontSizeOf(page, 'P')
		expect(fitted).toBeGreaterThan(24)
		await expect(field(page)).toHaveValue('')
		await expect(field(page)).toHaveAttribute('placeholder', String(fitted))
		await expect(auto(page)).toHaveAttribute('aria-pressed', 'true')
	})

	test('A key typed in the field does not reach the board', async ({ page }) => {
		await selectedPostIt(page, 'Plan', 24)
		await field(page).focus()
		await page.keyboard.press('Backspace')
		await page.keyboard.press('Backspace')
		await page.keyboard.press('Escape')
		expect(await sizeOf(page)).toBe(24)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('The control has no visible word', async ({ page }) => {
		await selectedPostIt(page, 'Plan')
		for (const button of [minus(page), plus(page), auto(page)]) {
			const label = (await button.getAttribute('aria-label')) ?? ''
			expect(label).not.toBe('')
			// The tooltip of the interface is its own element (IconButton), not a title.
			await button.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label)
		}
		expect((await field(page).getAttribute('aria-label')) ?? '').not.toBe('')
		// Once the pointer has left the buttons, no tooltip is shown and the control draws no word.
		await page.mouse.move(5, 5)
		await expect(page.getByRole('tooltip')).toHaveCount(0)
		expect(((await control(page).textContent()) ?? '').trim()).toBe('')
	})
})

test.describe('The text size is chosen with minus, a field, plus and Auto', () => {
	test('Typing a size imposes it', async ({ page }) => {
		await seed(page, { shapes: crewWorld('Ops') })
		await click(page, { x: 300, y: 222 })
		expect(await selectedIds(page)).toEqual(['C'])
		const input = page.getByTestId('shape-toolbar').getByTestId('text-size-input')
		await input.fill('20')
		await input.press('Enter')
		await expect.poll(() => fontSizeOf(page, 'C')).toBe(20)
		expect((await readShape(page, 'C')).fontSize).toBe(20)
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(input).toHaveValue('20')
	})

	test('A press on the control keeps the selection', async ({ page }) => {
		await seed(page, { shapes: crewWorld('Ops') })
		await click(page, { x: 300, y: 222 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.getByTestId('shape-toolbar').getByTestId('text-size-plus').click()
		await expect.poll(async () => (await readShape(page, 'C')).fontSize).toBe(15)
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(page.getByTestId('shape-toolbar')).toBeVisible()
	})
})

test.describe('The text of an element may hold an imposed size', () => {
	test('The size applies to the whole text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 200, 300, 300, 'One\nTwo words\nThree')] })
		await openText(page, 'P')
		// A word of the second paragraph is selected.
		await page.keyboard.press('ControlOrMeta+Home')
		await page.keyboard.press('ArrowDown')
		await page.keyboard.press('Shift+End')
		const input = page.getByTestId('text-toolbar').getByTestId('text-size-input')
		await input.fill('20')
		await input.press('Enter')
		await expect.poll(async () => (await readShape(page, 'P')).fontSize).toBe(20)
		await page.getByTestId('text-editor-input').focus()
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		const sizes = await page
			.getByTestId('text-P')
			.evaluate((el) =>
				Array.from(el.querySelectorAll('p')).map((p) =>
					Number.parseFloat(getComputedStyle(p).fontSize),
				),
			)
		expect(sizes).toEqual([20, 20, 20])
	})

	test('The size is not in the text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 200, 200, 200, '**Plan**')] })
		await click(page, { x: 400, y: 300 })
		const input = page.getByTestId('text-size-input')
		await input.fill('24')
		await input.press('Enter')
		await expect.poll(async () => (await readShape(page, 'P')).fontSize).toBe(24)
		expect((await readShape(page, 'P')).text).toBe('**Plan**')
	})

	test('A size keeps the other fields of the element', async ({ page }) => {
		const crew = crewWorld('Ops', { font: 'lora', textColor: '#6c3faf', verticalAlign: 'bottom' })
		await seed(page, { shapes: crew })
		const before = await readShape(page, 'C')
		await click(page, { x: 300, y: 222 })
		const input = page.getByTestId('shape-toolbar').getByTestId('text-size-input')
		await input.fill('20')
		await input.press('Enter')
		await expect.poll(async () => (await readShape(page, 'C')).fontSize).toBe(20)
		expect(await readShape(page, 'C')).toEqual({ ...before, fontSize: 20 })
	})

	test('A new element holds no imposed size', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 100, 100),
				...crewWorld('Ops'),
				{ ...rect('R', 800, 100), text: 'Go' },
				freeText('X', 800, 400, { text: 'Plan' }),
				avatar('V', 1000, 500, { text: 'Alice' }),
				{ ...connector('k', { x: 200, y: 600 }, { x: 460, y: 600 }, 'straight'), text: 'Yes' },
			],
		})
		const shapes = (await readDocument(page)).shapes
		expect(shapes.length).toBe(7)
		expect(shapes.filter((s) => s.fontSize !== undefined)).toEqual([])
	})
})

test.describe('The text size is chosen with minus, a field, plus and Auto', () => {
	test('A size chosen while editing shows at once', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 200, 200, 200, 'Plan')] })
		await openText(page, 'P')
		await page.keyboard.press('End')
		const before = await editorFontSize(page)
		await page.getByTestId('text-toolbar').getByTestId('text-size-plus').click()
		await expect.poll(() => editorFontSize(page)).toBe(before + 1)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('s')
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('Plans')
		expect((await readShape(page, 'P')).fontSize).toBe(before + 1)
	})
})

const palette = (page: Page) => page.getByTestId('composition-palette')

/** Two Post-its P at (100, 300) and Q at (400, 300), with the sizes given, both selected. */
async function twoPostIts(page: Page, a?: number, b?: number): Promise<void> {
	const p = postIt('P', 100, 300, 200, 200, 'One')
	const q = postIt('Q', 400, 300, 200, 200, 'Two')
	await seed(page, {
		shapes: [
			a === undefined ? p : { ...p, fontSize: a },
			b === undefined ? q : { ...q, fontSize: b },
		],
	})
	await click(page, { x: 200, y: 400 })
	await click(page, { x: 500, y: 400 }, { shift: true })
	expect(await selectedIds(page)).toEqual(['P', 'Q'])
	await expect(palette(page)).toBeVisible()
}

/** A Post-it P and the Governance Crew C of `crewWorld`, both selected. */
async function noteAndCrew(page: Page, a?: number, c?: number): Promise<void> {
	const p = postIt('P', 300, 600, 200, 200, 'Plan')
	const crew = crewWorld('Ops', c === undefined ? {} : { fontSize: c })
	await seed(page, { shapes: [...crew, a === undefined ? p : { ...p, fontSize: a }] })
	await click(page, { x: 400, y: 700 })
	await click(page, { x: 300, y: 222 }, { shift: true })
	expect(await selectedIds(page)).toEqual(['P', 'C'])
	await expect(palette(page)).toBeVisible()
}

async function typePaletteSize(page: Page, value: string): Promise<void> {
	const input = palette(page).getByTestId('text-size-input')
	await input.fill(value)
	await input.press('Enter')
}

test.describe('The text size applies to every selected element that carries text', () => {
	test('A typed size applies to every selected element', async ({ page }) => {
		await noteAndCrew(page)
		await typePaletteSize(page, '20')
		await expect.poll(() => sizeOf(page, 'P')).toBe(20)
		expect(await sizeOf(page, 'C')).toBe(20)
		expect(await fontSizeOf(page, 'P')).toBe(20)
		expect(await fontSizeOf(page, 'C')).toBe(20)
	})

	test('Different sizes show a dash', async ({ page }) => {
		await twoPostIts(page, 20, 30)
		const input = palette(page).getByTestId('text-size-input')
		await expect(input).toHaveValue('')
		await expect(input).toHaveAttribute('placeholder', '—')
	})

	test('A shared size is shown', async ({ page }) => {
		await twoPostIts(page, 20, 20)
		await expect(palette(page).getByTestId('text-size-input')).toHaveValue('20')
	})

	test('Plus steps each element from its own size', async ({ page }) => {
		await twoPostIts(page, 20, 30)
		await palette(page).getByTestId('text-size-plus').click()
		await expect.poll(() => sizeOf(page, 'P')).toBe(21)
		expect(await sizeOf(page, 'Q')).toBe(31)
	})

	test('Auto clears every selected element', async ({ page }) => {
		await noteAndCrew(page, 20, 30)
		await palette(page).getByTestId('text-size-auto').click()
		await expect.poll(() => sizeOf(page, 'P')).toBeUndefined()
		expect(await sizeOf(page, 'C')).toBeUndefined()
		expect(await fontSizeOf(page, 'C')).toBe(14)
		expect(await fontSizeOf(page, 'P')).toBeGreaterThan(30)
	})

	test('An element without text is left alone', async ({ page }) => {
		// A star of the Investment Horizon carries no text, like an image.
		await seed(page, {
			shapes: [postIt('P', 100, 300, 200, 200, 'Plan'), star('S', 'starMaintenance', 500, 380)],
		})
		await click(page, { x: 200, y: 400 })
		await click(page, { x: 514, y: 394 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'S'])
		const before = await readShape(page, 'S')
		await typePaletteSize(page, '20')
		await expect.poll(() => sizeOf(page, 'P')).toBe(20)
		expect(await readShape(page, 'S')).toEqual(before)
	})

	test('No control for a selection without text', async ({ page }) => {
		await seed(page, {
			shapes: [star('S', 'starMaintenance', 300, 380), star('T', 'starImprovement', 500, 380)],
		})
		await click(page, { x: 314, y: 394 })
		await click(page, { x: 514, y: 394 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['S', 'T'])
		await expect(palette(page)).toBeVisible()
		await expect(palette(page).getByTestId('text-size')).toHaveCount(0)
	})

	test('The members of a selected group take the size', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...postIt('P', 100, 300, 200, 200, 'One'), group: 'g' },
				{ ...postIt('Q', 400, 300, 200, 200, 'Two'), group: 'g' },
				postIt('R', 700, 300, 200, 200, 'Three'),
			],
			groups: [{ id: 'g' }],
		})
		await click(page, { x: 200, y: 400 })
		await click(page, { x: 800, y: 400 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['P', 'Q', 'R'])
		await typePaletteSize(page, '18')
		await expect.poll(() => sizeOf(page, 'P')).toBe(18)
		expect(await sizeOf(page, 'Q')).toBe(18)
		expect(await sizeOf(page, 'R')).toBe(18)
	})
})
