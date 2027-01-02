import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { SYSTEM_STACK } from '../../apps/editor/src/app/text/fonts'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	avatar,
	base,
	buildTtufx,
	chooseLanguage,
	choosePostItColor,
	click,
	fontFamilyOf,
	fontFamilyOfEditor,
	fontSizeOf,
	freeText,
	letterBox,
	linkColorOf,
	openEditor,
	openFile,
	outlineOf,
	part,
	postIt,
	pressedValigns,
	readHistory,
	readShape,
	readTtufx,
	redo,
	saveFile,
	seed,
	selectedIds,
	textColorOf,
	textColorOfEditor,
	turf,
	undo,
	valignButton,
	words,
} from './helpers'
import { setDocumentColors } from './helpers/document-colors'

/** The four bundled fonts and their families, in the order of the menu. */
const FONTS = [
	['inter', 'Inter'],
	['lora', 'Lora'],
	['caveat', 'Caveat'],
	['jetbrains-mono', 'JetBrains Mono'],
] as const

const VIOLET = '#6c3faf'
const RED = '#bf3a39'

/** The fifteen swatches of the shared palette, in the order of `shape-toolbar`. */
const SWATCHES = [
	'000000',
	'6b6b6b',
	'ffffff',
	'bf3a39',
	'a85104',
	'896301',
	'6a6d00',
	'227901',
	'057957',
	'087679',
	'0470a5',
	'334fb8',
	'6c3faf',
	'a243a1',
	'b63a79',
] as const

const fontTrigger = (page: Page) => page.getByTestId('text-font')
const fontMenu = (page: Page) => page.getByTestId('font-palette')
const fontEntry = (page: Page, key?: string) =>
	page.getByTestId(key === undefined ? 'font-system' : `font-${key}`)
const colorTrigger = (page: Page) => page.getByTestId('text-color')
const colorMenu = (page: Page) => page.getByTestId('color-palette')
const swatch = (page: Page, name: string) => page.getByTestId(`color-${name}`)

/** `#rrggbb` to the `rgb()` form the computed style reports. */
function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

/** The first family of a computed `font-family`, without its quotes. */
function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

async function expectFamily(page: Page, id: string, family: string): Promise<void> {
	await expect
		.poll(async () => firstFamily(await fontFamilyOf(page, id)), { timeout: 5000 })
		.toBe(family)
}

async function openFontMenu(page: Page): Promise<void> {
	await fontTrigger(page).click()
	await expect(fontMenu(page)).toBeVisible()
}

async function chooseFont(page: Page, key?: string): Promise<void> {
	await openFontMenu(page)
	await fontEntry(page, key).click()
	await expect(fontMenu(page)).toHaveCount(0)
}

async function openTextColorMenu(page: Page): Promise<void> {
	await colorTrigger(page).click()
	await expect(colorMenu(page)).toBeVisible()
}

async function chooseTextColor(page: Page, name: string): Promise<void> {
	await openTextColorMenu(page)
	await swatch(page, name).click()
	await expect(colorMenu(page)).toHaveCount(0)
}

/** Selects a shape with one press, at a document point of its surface. */
async function select(page: Page, id: string, at?: { x: number; y: number }): Promise<void> {
	const s = await readShape(page, id)
	const point = at ?? (s.kind === 'base' ? outlineOf(s) : { x: s.x + s.w / 2, y: s.y + s.h / 2 })
	await click(page, point)
	expect(await selectedIds(page)).toEqual([id])
}

/** The ids of the menu entries shown as pressed. */
async function pressed(page: Page, menu: 'font' | 'color'): Promise<string[]> {
	return (menu === 'font' ? fontMenu(page) : colorMenu(page))
		.locator('button[aria-pressed="true"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? '')) as Promise<
		string[]
	>
}

/** Opens the label of a shape for editing, with a double click on its surface. */
async function openText(page: Page, id: string): Promise<void> {
	const s = await readShape(page, id)
	const at = await page.evaluate(
		(p) => {
			const hook = window.__e2e
			if (!hook) throw new Error('hook not ready')
			return hook.toScreen(p)
		},
		{ x: s.x + s.w / 2, y: s.y + s.h / 2 },
	)
	await page.mouse.dblclick(at.x, at.y)
	await expect(page.getByTestId('text-editor-input')).toBeVisible()
}

/** A long text for a label or a Post-it. */
const LONG = words(30)

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The text of a shape takes one of four bundled fonts or the system font', () => {
	test('A new shape keeps the system font', async ({ page }) => {
		await page.getByTestId('palette-postIt').click()
		await click(page, { x: 300, y: 250 })
		const postItId = (await selectedIds(page))[0] ?? ''
		await page.keyboard.type('Plan')
		await page.keyboard.press('Escape')

		await page.getByTestId('palette-crewGovernance').click()
		await click(page, { x: 500, y: 450 })
		const crewId = (await selectedIds(page))[0] ?? ''
		await openText(page, crewId)
		await page.keyboard.type('Ops')
		await page.keyboard.press('Escape')

		await click(page, { x: 900, y: 600 })
		expect(await selectedIds(page)).toEqual([])
		for (const id of [postItId, crewId]) {
			expect(firstFamily(await fontFamilyOf(page, id))).toBe(firstFamily(SYSTEM_STACK))
			expect((await readShape(page, id)).font).toBeUndefined()
		}
	})

	test('Each font is drawn on the text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 200, 200, 'Plan')] })
		await select(page, 'P')
		for (const [key, family] of FONTS) {
			await chooseFont(page, key)
			await expectFamily(page, 'P', family)
			expect((await readShape(page, 'P')).font).toBe(key)
		}
	})

	test('The font of a label is drawn', async ({ page }) => {
		const shapes: Shape[] = [
			{ ...base('A', 100, 100, 300, 300), text: 'Sales' },
			{ ...turf('T', 500, 100, 400, 120), text: 'Zone' },
			{
				id: 'C',
				kind: 'crewGovernance',
				x: 100,
				y: 500,
				w: 452,
				h: 44,
				text: 'Ops',
			},
			{
				id: 'F',
				kind: 'forumRegional',
				x: 700,
				y: 500,
				w: 278,
				h: 64,
				text: 'Market',
			},
		]
		await seed(page, { shapes })
		for (const shape of shapes) {
			await select(page, shape.id)
			await chooseFont(page, 'lora')
			await expectFamily(page, shape.id, 'Lora')
		}
	})

	test('The font of a Post-it and of a free text is drawn', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200, 'Plan'), freeText('X', 500, 100, { text: 'Note' })],
		})
		for (const id of ['P', 'X']) {
			await select(page, id)
			await chooseFont(page, 'jetbrains-mono')
			await expectFamily(page, id, 'JetBrains Mono')
		}
	})

	test('The font of an avatar name is drawn', async ({ page }) => {
		await seed(page, { shapes: [avatar('V', 300, 300, { text: 'Alice' })] })
		await select(page, 'V')
		await chooseFont(page, 'caveat')
		await expectFamily(page, 'V', 'Caveat')
	})

	test('The font applies to the whole text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 300, 200, 'Plan and act')] })
		await openText(page, 'P')
		for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft')
		await chooseFont(page, 'caveat')
		// The choice applies to the shape at once, with no need to leave the edit mode.
		expect(firstFamily(await fontFamilyOfEditor(page))).toBe('Caveat')
		await page.keyboard.press('Escape')
		await expectFamily(page, 'P', 'Caveat')
		expect((await readShape(page, 'P')).text).toBe('Plan and act')
	})

	test('The headings keep their relative sizes in another font', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 100, 300, 300, '# Titre\ncorps du texte')] })
		await select(page, 'P')
		await chooseFont(page, 'lora')
		const sizes = await page.getByTestId('text-P').evaluate((root) => {
			const h1 = root.querySelector('h1')
			const p = root.querySelector('p')
			return {
				heading: Number(getComputedStyle(h1 as Element).fontSize.replace('px', '')),
				body: Number(getComputedStyle(p as Element).fontSize.replace('px', '')),
			}
		})
		expect(sizes.heading).toBeGreaterThan(sizes.body)
	})

	test('A font the page does not know is drawn in the system font and kept', async ({ page }) => {
		const file = buildTtufx({
			document: {
				shapes: [{ ...postIt('P', 200, 200, 200, 200, 'Plan'), font: 'no-such-font' }],
			},
		})
		const opened = await openFile(page, file)
		expect(firstFamily(await fontFamilyOf(opened, 'P'))).toBe(firstFamily(SYSTEM_STACK))
		const saved = await saveFile(opened)
		expect(readTtufx(saved.bytes).document.shapes[0]?.font).toBe('no-such-font')
	})
})

test.describe('The font is chosen in a font sub-menu', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 300, 200, 'Plan')] })
		await select(page, 'P')
	})

	test('The font menu lists the five choices', async ({ page }) => {
		await openFontMenu(page)
		const entries = fontMenu(page).locator('button')
		await expect(entries).toHaveCount(5)
		expect(
			await entries.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid'))),
		).toEqual(['font-system', 'font-inter', 'font-lora', 'font-caveat', 'font-jetbrains-mono'])
		expect(await entries.evaluateAll((nodes) => nodes.map((n) => n.textContent))).toEqual([
			'System',
			'Inter',
			'Lora',
			'Caveat',
			'JetBrains Mono',
		])
	})

	test('Each entry is drawn in its own font', async ({ page }) => {
		await openFontMenu(page)
		const families = await fontMenu(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).fontFamily))
		expect(families.map((f) => firstFamily(f))).toEqual([
			firstFamily(SYSTEM_STACK),
			'Inter',
			'Lora',
			'Caveat',
			'JetBrains Mono',
		])
	})

	test('Choosing an entry changes the whole shape', async ({ page }) => {
		await chooseFont(page, 'caveat')
		await expectFamily(page, 'P', 'Caveat')
		await expect(fontMenu(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('The current font is marked', async ({ page }) => {
		// The font is given through the menu first: a press on it would then mark the entry.
		await chooseFont(page, 'lora')
		await openFontMenu(page)
		expect(await pressed(page, 'font')).toEqual(['font-lora'])
	})

	test('A shape with no font marks System', async ({ page }) => {
		await openFontMenu(page)
		expect(await pressed(page, 'font')).toEqual(['font-system'])
	})

	test('Escape closes the font list only', async ({ page }) => {
		const before = await readHistory(page)
		await openFontMenu(page)
		await page.keyboard.press('Escape')
		await expect(fontMenu(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['P'])
		expect((await readShape(page, 'P')).font).toBeUndefined()
		expect(await readHistory(page)).toEqual(before)
	})

	test('A press outside closes the font list', async ({ page }) => {
		await openFontMenu(page)
		await click(page, { x: 900, y: 600 })
		await expect(fontMenu(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
		expect((await readShape(page, 'P')).font).toBeUndefined()
	})

	test('The font list stays inside the board', async ({ page }) => {
		await seed(page, { shapes: [postIt('B', 400, 620, 200, 100, 'Plan')] })
		await select(page, 'B', { x: 500, y: 650 })
		await openFontMenu(page)
		const board = await page.getByTestId('board').boundingBox()
		const menu = await fontMenu(page).boundingBox()
		expect(board && menu).toBeTruthy()
		if (!board || !menu) return
		expect(menu.x).toBeGreaterThanOrEqual(board.x - 1)
		expect(menu.y).toBeGreaterThanOrEqual(board.y - 1)
		expect(menu.x + menu.width).toBeLessThanOrEqual(board.x + board.width + 1)
		expect(menu.y + menu.height).toBeLessThanOrEqual(board.y + board.height + 1)
	})

	test('A font is chosen with the keyboard', async ({ page }) => {
		await openFontMenu(page)
		for (let i = 0; i < 10; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'font-jetbrains-mono') break
			await page.keyboard.press('Tab')
		}
		expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe(
			'font-jetbrains-mono',
		)
		await page.keyboard.press('Enter')
		await expect(fontMenu(page)).toHaveCount(0)
		await expectFamily(page, 'P', 'JetBrains Mono')
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('The font menu follows the language', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openFontMenu(page)
		await expect(fontEntry(page)).toHaveAccessibleName('Système')
		await chooseLanguage(page, 'en')
		await openFontMenu(page)
		await expect(fontMenu(page)).toBeVisible()
		await expect(fontEntry(page)).toHaveAccessibleName('System')
		await expect(fontEntry(page, 'inter')).toHaveAccessibleName('Inter')
	})
})

test.describe('The text color is chosen among the fifteen swatches and Automatic', () => {
	test('The text color palette lists Automatic and the fifteen swatches', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'G', kind: 'crewGovernance', x: 200, y: 300, w: 452, h: 44, text: 'Ops' }],
		})
		await select(page, 'G')
		await openTextColorMenu(page)
		const boxes = await colorMenu(page)
			.locator('button')
			.evaluateAll((nodes) =>
				nodes.map((n) => {
					const r = n.getBoundingClientRect()
					return { id: n.getAttribute('data-testid'), x: Math.round(r.x), y: Math.round(r.y) }
				}),
			)
		expect(boxes.map((b) => b.id)).toEqual([
			'color-automatic',
			...SWATCHES.map((hex) => `color-${hex}`),
		])
		const [automatic, ...grid] = boxes
		// Automatic alone on the first row, above the grid of fifteen.
		expect(grid.every((b) => b.y > (automatic?.y ?? 0))).toBe(true)
		const rows = [...new Set(grid.map((b) => b.y))].sort((a, b) => a - b)
		const columns = [...new Set(grid.map((b) => b.x))].sort((a, b) => a - b)
		expect(rows).toHaveLength(3)
		expect(columns).toHaveLength(5)
		grid.forEach((b, i) => {
			expect(b.y, `${b.id} row`).toBe(rows[Math.floor(i / 5)])
			expect(b.x, `${b.id} column`).toBe(columns[i % 5])
		})
	})

	test('Automatic uses the color of the kind', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'F', kind: 'crewFacilitation', x: 100, y: 100, w: 452, h: 44, text: 'A' },
				{ id: 'P', kind: 'crewPlatform', x: 100, y: 300, w: 452, h: 44, text: 'A' },
			],
		})
		expect(await textColorOf(page, 'F')).toBe(rgb('#ffffff'))
		expect(await textColorOf(page, 'P')).toBe(rgb('#000000'))
	})

	test('A swatch colors the whole text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 250, 250, 'Un\nDeux\nTrois')] })
		await select(page, 'P')
		await chooseTextColor(page, '6c3faf')
		expect(await textColorOf(page, 'P')).toBe(rgb(VIOLET))
		const colors = await page
			.getByTestId('text-P')
			.locator('p')
			.evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).color))
		expect(colors).toEqual([rgb(VIOLET), rgb(VIOLET), rgb(VIOLET)])
	})

	test('Automatic restores the color of the kind', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'P',
					kind: 'crewPlatform',
					x: 100,
					y: 300,
					w: 452,
					h: 44,
					text: 'A',
					textColor: VIOLET,
				},
			],
		})
		await select(page, 'P')
		await chooseTextColor(page, 'automatic')
		expect(await textColorOf(page, 'P')).toBe(rgb('#000000'))
		expect((await readShape(page, 'P')).textColor).toBeUndefined()
	})

	test('The current text color is marked', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 200, 200, 300, 200, 'Plan'), textColor: VIOLET }],
		})
		await select(page, 'P')
		await openTextColorMenu(page)
		expect(await pressed(page, 'color')).toEqual(['color-6c3faf'])
	})

	test('Automatic is marked when there is no color', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 300, 200, 'Plan')] })
		await select(page, 'P')
		await openTextColorMenu(page)
		expect(await pressed(page, 'color')).toEqual(['color-automatic'])
	})

	test('A link keeps its own color', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 200, 200, 300, 250, '[unFIX](https://unfix.com) and more')],
		})
		await select(page, 'P')
		await chooseTextColor(page, '6c3faf')
		expect(await textColorOf(page, 'P')).toBe(rgb(VIOLET))
		// The Blue strong tone of the shared palette (change `text-marks`).
		expect(await linkColorOf(page, 'P')).toBe(rgb('#0470a5'))
		const decoration = await page
			.getByTestId('text-P')
			.locator('a')
			.evaluate((a) => getComputedStyle(a).textDecorationLine)
		expect(decoration).toContain('underline')
	})

	test('The line through takes the text color', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 200, 200, 300, 250, '~~Alpha~~ [~~Beta~~](https://unfix.com)')],
		})
		await select(page, 'P')
		await chooseTextColor(page, 'bf3a39')
		const look = await page.getByTestId('text-P').evaluate((root) => {
			const out: Record<string, { color: string; struck: boolean }> = {}
			const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
			for (let node = walker.nextNode(); node; node = walker.nextNode()) {
				const word = (node.textContent ?? '').trim()
				const el = node.parentElement
				if (word === '' || !el) continue
				let struck = false
				for (let e: Element | null = el; e && e !== root.parentElement; e = e.parentElement) {
					if (getComputedStyle(e).textDecorationLine.includes('line-through')) struck = true
				}
				out[word] = { color: getComputedStyle(el).color, struck }
			}
			return out
		})
		expect(look).toEqual({
			Alpha: { color: rgb(RED), struck: true },
			Beta: { color: rgb('#0470a5'), struck: true },
		})
	})

	test('A color outside the palette keeps no swatch pressed', async ({ page }) => {
		const file = buildTtufx({
			document: {
				shapes: [
					{
						...turf('T', 200, 200, 400, 120),
						text: 'Zone',
						textColor: '#123456',
					},
				],
			},
		})
		const opened = await openFile(page, file)
		expect(await textColorOf(opened, 'T')).toBe(rgb('#123456'))
		await select(opened, 'T')
		await openTextColorMenu(opened)
		expect(await pressed(opened, 'color')).toEqual([])
	})

	test('A text color of the earlier palette is kept and drawn', async ({ page }) => {
		// #8d4540 is the Brick of the earlier palette: a document that holds it is never migrated.
		const file = buildTtufx({
			document: { shapes: [{ ...postIt('P', 200, 200, 300, 200, 'Plan'), textColor: '#8d4540' }] },
		})
		const opened = await openFile(page, file)
		expect(await textColorOf(opened, 'P')).toBe(rgb('#8d4540'))
		await select(opened, 'P')
		await openTextColorMenu(opened)
		await expect(colorMenu(opened).locator('button')).toHaveCount(16)
		expect(await pressed(opened, 'color')).toEqual([])
		expect((await readShape(opened, 'P')).textColor).toBe('#8d4540')
		expect(await textColorOf(opened, 'P')).toBe(rgb('#8d4540'))
	})

	test('The text color menu stays inside the board', async ({ page }) => {
		await seed(page, { shapes: [postIt('B', 400, 620, 200, 100, 'Plan')] })
		await select(page, 'B', { x: 500, y: 650 })
		await openTextColorMenu(page)
		const board = await page.getByTestId('board').boundingBox()
		const menu = await colorMenu(page).boundingBox()
		expect(board && menu).toBeTruthy()
		if (!board || !menu) return
		expect(menu.x).toBeGreaterThanOrEqual(board.x - 1)
		expect(menu.y).toBeGreaterThanOrEqual(board.y - 1)
		expect(menu.x + menu.width).toBeLessThanOrEqual(board.x + board.width + 1)
		expect(menu.y + menu.height).toBeLessThanOrEqual(board.y + board.height + 1)
	})

	test('The text color menu follows the language', async ({ page }) => {
		// The fixture first: a seed replaces the document, and a document that records no language
		// follows the host locale, so the language is chosen on the document the menu is shown on.
		await seed(page, { shapes: [postIt('P', 200, 200, 300, 200, 'Plan')] })
		await chooseLanguage(page, 'fr')
		await select(page, 'P')
		await openTextColorMenu(page)
		await expect(swatch(page, 'automatic')).toHaveAccessibleName('Automatique')
		await chooseLanguage(page, 'en')
		await select(page, 'P')
		await openTextColorMenu(page)
		await expect(colorMenu(page)).toBeVisible()
		await expect(swatch(page, 'automatic')).toHaveAccessibleName('Automatic')
	})
})

test.describe('The font and the color belong to the shape and not to its text', () => {
	test('The text in the document does not change with the style', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 300, 200, '**Plan**')] })
		await select(page, 'P')
		await chooseFont(page, 'caveat')
		await chooseTextColor(page, '6c3faf')
		expect((await readShape(page, 'P')).text).toBe('**Plan**')
	})

	test('A font and a color keep the other fields of the shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...base('A', 100, 100, 416, 400, { kind: 'baseStronglyAligned', fill: '#bfbfbf' }),
					iconFill: VIOLET,
					text: 'Sales',
				},
			],
		})
		const before = await readShape(page, 'A')
		await select(page, 'A')
		await chooseFont(page, 'lora')
		await chooseTextColor(page, '227901')
		const after = await readShape(page, 'A')
		expect(after.font).toBe('lora')
		expect(after.textColor).toBe('#227901')
		const { font: _font, textColor: _color, ...rest } = after
		const { font: _f0, textColor: _c0, ...kept } = before
		expect(rest).toEqual(kept)
	})

	test('The font and the color are chosen one at a time', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 200, w: 452, h: 44, text: 'Ops' }],
		})
		await select(page, 'C')
		await chooseFont(page, 'caveat')
		await chooseTextColor(page, 'bf3a39')
		await openFontMenu(page)
		expect(await pressed(page, 'font')).toEqual(['font-caveat'])
		await page.keyboard.press('Escape')
		await openTextColorMenu(page)
		expect(await pressed(page, 'color')).toEqual(['color-bf3a39'])
		await page.keyboard.press('Escape')
		await expectFamily(page, 'C', 'Caveat')
		expect(await textColorOf(page, 'C')).toBe(rgb(RED))
	})

	test('A choice made while editing shows at once', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 300, 250)] })
		await openText(page, 'P')
		await page.keyboard.type('Plan')
		await chooseFont(page, 'caveat')
		expect(firstFamily(await fontFamilyOfEditor(page))).toBe('Caveat')
		await chooseTextColor(page, '6c3faf')
		expect(await textColorOfEditor(page)).toBe(rgb(VIOLET))
		await expect(page.getByTestId('text-editor-input')).toBeVisible()
	})
})

test.describe('The measure and the fit follow the font', () => {
	test('A long label is fitted again in a wider font', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 100, y: 200, w: 452, h: 44, text: LONG }],
		})
		await select(page, 'C')
		await chooseFont(page, 'caveat')
		const shape = await readShape(page, 'C')
		const expected = await page.evaluate(
			([t, w, h]) => window.__e2e?.fit('crewBar', t, w, h, 'caveat') ?? null,
			[shape.text ?? '', shape.w, shape.h] as const,
		)
		expect(await fontSizeOf(page, 'C')).toBe(expected)
		expect(await fontSizeOf(page, 'C')).toBeGreaterThanOrEqual(8)
		const area = await part(page, 'C', 'label').boundingBox()
		const letters = await letterBox(page, 'C')
		expect(area && letters).toBeTruthy()
		if (!area || !letters) return
		expect(letters.x).toBeGreaterThanOrEqual(area.x - 1)
		expect(letters.y).toBeGreaterThanOrEqual(area.y - 1)
		expect(letters.x + letters.w).toBeLessThanOrEqual(area.x + area.width + 1)
		expect(letters.y + letters.h).toBeLessThanOrEqual(area.y + area.height + 1)
	})

	test('A text still fits its area after a font change', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 200, w: 452, h: 44, text: LONG }],
		})
		await select(page, 'C')
		for (const [key] of FONTS) {
			await chooseFont(page, key)
			expect(await fontSizeOf(page, 'C')).toBeGreaterThanOrEqual(8)
			const area = await part(page, 'C', 'label').boundingBox()
			const letters = await letterBox(page, 'C')
			expect(area && letters).toBeTruthy()
			if (!area || !letters) return
			expect(letters.x).toBeGreaterThanOrEqual(area.x - 1)
			expect(letters.x + letters.w).toBeLessThanOrEqual(area.x + area.width + 1)
		}
	})

	test('Two shapes with the same text in different fonts are fitted apart', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('S', 100, 100, 200, 200, words(25)),
				{ ...postIt('C', 400, 100, 200, 200, words(25)), font: 'caveat' },
			],
		})
		const system = await fontSizeOf(page, 'S')
		const caveat = await fontSizeOf(page, 'C')
		const freshSystem = await page.evaluate(
			([t, w, h]) => window.__e2e?.fit('postIt', t, w, h) ?? null,
			[words(25), 200, 200] as const,
		)
		const freshCaveat = await page.evaluate(
			([t, w, h]) => window.__e2e?.fit('postIt', t, w, h, 'caveat') ?? null,
			[words(25), 200, 200] as const,
		)
		expect(system).toBe(freshSystem)
		expect(caveat).toBe(freshCaveat)
	})

	test('A Post-it keeps its text inside after a font change', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 150, 200, 200, words(40))] })
		const before = await readShape(page, 'P')
		await select(page, 'P')
		await chooseFont(page, 'caveat')
		const after = await readShape(page, 'P')
		expect(after.h).toBeGreaterThanOrEqual(before.h)
		const box = await page.getByTestId('shape-P').boundingBox()
		const letters = await letterBox(page, 'P')
		expect(box && letters).toBeTruthy()
		if (!box || !letters) return
		expect(letters.x).toBeGreaterThanOrEqual(box.x - 1)
		expect(letters.y).toBeGreaterThanOrEqual(box.y - 1)
		expect(letters.x + letters.w).toBeLessThanOrEqual(box.x + box.width + 1)
		expect(letters.y + letters.h).toBeLessThanOrEqual(box.y + box.height + 1)
	})

	test('A font that fails to load leaves the board usable', async ({ page, context }) => {
		// A woff2 that cannot be fetched used to reject `loadFonts`, and the board never started
		// (review finding). It now starts with the system stack, and the text is fitted again.
		await context.route('**/*.woff2', (route) => route.abort())
		const text = words(40)
		const file = buildTtufx({
			document: { shapes: [{ ...postIt('P', 100, 100, 200, 200, text), font: 'caveat' }] },
		})
		const opened = await openFile(page, file)
		// The shape is drawn: the face it names never arrived, so the system stack draws it.
		await expect(opened.getByTestId('text-P')).toBeVisible()
		expect(await opened.evaluate(() => document.fonts.check('16px "Caveat"'))).toBe(false)
		// The fit follows the font that is really drawn, and keeps the text inside the Post-it.
		const expected = await opened.evaluate(
			([t, w, h]) => window.__e2e?.fit('postIt', t, w, h) ?? null,
			[text, 200, 200] as const,
		)
		expect(await fontSizeOf(opened, 'P')).toBe(expected)
		const box = await opened.getByTestId('shape-P').boundingBox()
		const letters = await letterBox(opened, 'P')
		expect(box && letters).toBeTruthy()
		if (!box || !letters) return
		expect(letters.x).toBeGreaterThanOrEqual(box.x - 1)
		expect(letters.y).toBeGreaterThanOrEqual(box.y - 1)
		expect(letters.x + letters.w).toBeLessThanOrEqual(box.x + box.width + 1)
		expect(letters.y + letters.h).toBeLessThanOrEqual(box.y + box.height + 1)
	})
})

test.describe('The fill color of a Post-it is chosen apart from its font and text color', () => {
	/** The fill the page draws for the figure of a shape. */
	async function drawnFill(page: Page, id = 'P'): Promise<string> {
		return (await part(page, id, 'body').getAttribute('fill')) ?? ''
	}

	test('A fill choice keeps the font and the text color', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 200, 200, 250, 250, 'Plan'), font: 'caveat', textColor: VIOLET }],
		})
		await select(page, 'P')
		await choosePostItColor(page, 'green')
		await expectFamily(page, 'P', 'Caveat')
		expect(await textColorOf(page, 'P')).toBe(rgb(VIOLET))
		const shape = await readShape(page, 'P')
		expect(shape.font).toBe('caveat')
		expect(shape.textColor).toBe(VIOLET)
		expect(shape.fill).toBe('#c7e9b8')
		expect(await drawnFill(page)).toBe('#c7e9b8')
	})

	test('A text color choice keeps the fill', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 250, 250, 'Plan')] })
		await select(page, 'P')
		await choosePostItColor(page, 'blue')
		await chooseTextColor(page, '6c3faf')
		expect(await drawnFill(page)).toBe('#bfdcf5')
		const shape = await readShape(page, 'P')
		expect(shape.fill).toBe('#bfdcf5')
		expect(shape.textColor).toBe(VIOLET)
		expect(await textColorOf(page, 'P')).toBe(rgb(VIOLET))
	})

	test('The fill of a Post-it is not a text color', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 250, 250, 'Plan')] })
		await select(page, 'P')
		await choosePostItColor(page, 'orange')
		await openTextColorMenu(page)
		// The text keeps the colour of its kind, and no text colour is written.
		expect(await textColorOf(page, 'P')).toBe(rgb('#1f1f1f'))
		expect((await readShape(page, 'P')).textColor).toBeUndefined()
		expect(await pressed(page, 'color')).toEqual(['color-automatic'])
		// Fifteen swatches and Automatic, and none of them is one of the six colours of a Post-it.
		const ids = await colorMenu(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
		expect(ids).toEqual(['color-automatic', ...SWATCHES.map((hex) => `color-${hex}`)])
		for (const colour of ['fff3a0', 'ffd1dc', 'c7e9b8', 'bfdcf5', 'ffd8a8', 'dcdcdc']) {
			expect(ids, colour).not.toContain(`color-${colour}`)
		}
	})
})

// ------------------------------- the vertical alignment belongs to the shape (text-vertical-align)

test.describe('The vertical alignment belongs to the shape and not to its text', () => {
	/** Selects a shape alone, opens its label for editing and gives it an alignment. */
	async function align(
		page: Page,
		id: string,
		value: 'top' | 'middle' | 'bottom',
		leave = true,
	): Promise<void> {
		await select(page, id)
		await page.keyboard.press('Enter')
		await valignButton(page, value).click()
		if (leave) await page.keyboard.press('Escape')
	}

	test('The alignment is not in the text', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 200, w: 452, h: 44, text: '**Ops**' }],
		})
		await align(page, 'C', 'bottom')
		const shape = await readShape(page, 'C')
		expect(shape.verticalAlign).toBe('bottom')
		expect(shape.text).toBe('**Ops**')
	})

	test('The alignment keeps the other fields of the shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...base('A', 100, 100, 416, 400, { kind: 'baseStronglyAligned', fill: '#bfbfbf' }),
					iconFill: VIOLET,
					text: 'Sales',
					font: 'lora',
					textColor: '#227901',
				},
			],
		})
		const before = await readShape(page, 'A')
		await align(page, 'A', 'middle')
		const after = await readShape(page, 'A')
		expect(after.verticalAlign).toBe('middle')
		const { verticalAlign: _v, ...rest } = after
		expect(rest).toEqual(before)
	})

	test('The font, the color and the alignment are independent', async ({ page }) => {
		await seed(page, { shapes: [{ ...turf('T', 100, 200, 594, 112), text: 'Field' }] })
		await select(page, 'T')
		await chooseFont(page, 'caveat')
		await chooseTextColor(page, 'bf3a39')
		await align(page, 'T', 'bottom')
		await select(page, 'T')
		await chooseFont(page)
		const shape = await readShape(page, 'T')
		expect(shape.verticalAlign).toBe('bottom')
		expect(shape.textColor).toBe(RED)
		expect(shape.font).toBeUndefined()
	})

	test('The default is top', async ({ page }) => {
		const shapes = [
			{ id: 'B', kind: 'baseStronglyAligned', x: 100, y: 100, w: 416, h: 400, text: 'Sales' },
			{ id: 'T', kind: 'turfTeamOfTeams', x: 600, y: 100, w: 394, h: 112, text: 'Field' },
			{ id: 'C', kind: 'crewGovernance', x: 600, y: 300, w: 452, h: 44, text: 'Ops' },
			{ id: 'F', kind: 'forumRegional', x: 700, y: 100, w: 143, h: 226, text: 'Plan' },
		]
		for (const shape of shapes) {
			await seed(page, { shapes: [shape] })
			await select(page, shape.id)
			await page.keyboard.press('Enter')
			expect(await pressedValigns(page), shape.id).toEqual(['top'])
			await page.keyboard.press('Escape')
			expect((await readShape(page, shape.id)).verticalAlign, shape.id).toBeUndefined()
		}
	})

	test('Choosing the default removes the choice', async ({ page }) => {
		await seed(page, { shapes: [{ ...turf('T', 100, 200, 594, 112), text: 'Field' }] })
		await align(page, 'T', 'bottom')
		await align(page, 'T', 'top')
		const saved = readTtufx((await saveFile(page)).bytes).document.shapes as unknown as Record<
			string,
			unknown
		>[]
		expect(saved.find((x) => x.id === 'T')).toBeDefined()
		expect(saved.find((x) => x.id === 'T')).not.toHaveProperty('verticalAlign')
	})

	test('The default of a free shape is middle', async ({ page }) => {
		const shapes = [
			{ id: 'O', kind: 'shapeOval', x: 300, y: 300, w: 160, h: 100, text: 'A' },
			{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100, text: 'B' },
			{ id: 'D', kind: 'shapeDiamond', x: 300, y: 300, w: 140, h: 100, text: 'C' },
			{ id: 'T', kind: 'shapeTriangle', x: 300, y: 300, w: 120, h: 104, text: 'D' },
		]
		for (const shape of shapes) {
			await seed(page, { shapes: [shape] })
			await select(page, shape.id)
			await page.keyboard.press('Enter')
			expect(await pressedValigns(page), shape.id).toEqual(['middle'])
			await page.keyboard.press('Escape')
			expect((await readShape(page, shape.id)).verticalAlign, shape.id).toBeUndefined()
		}
	})

	test('Choosing middle on a free shape removes the choice', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100, text: 'Plan' }],
		})
		await align(page, 'R', 'top')
		expect((await readShape(page, 'R')).verticalAlign).toBe('top')
		await align(page, 'R', 'middle')
		const saved = readTtufx((await saveFile(page)).bytes).document.shapes as unknown as Record<
			string,
			unknown
		>[]
		expect(saved.find((x) => x.id === 'R')).toBeDefined()
		expect(saved.find((x) => x.id === 'R')).not.toHaveProperty('verticalAlign')
	})

	test('The current alignment changes nothing', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...turf('T', 100, 200, 594, 112), text: 'Field', verticalAlign: 'middle' }],
		})
		const before = await readShape(page, 'T')
		const steps = (await readHistory(page)).undo
		await select(page, 'T')
		await page.keyboard.press('Enter')
		await valignButton(page, 'middle').click()
		await page.keyboard.press('Escape')
		expect(await readShape(page, 'T')).toEqual(before)
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('A choice on a kind that offers none has no effect', async ({ page }) => {
		const bytes = buildTtufx({
			document: {
				shapes: [
					{
						id: 'P',
						kind: 'postIt',
						x: 100,
						y: 100,
						w: 200,
						h: 200,
						text: 'Plan',
						verticalAlign: 'bottom',
					},
				],
			},
		})
		const opened = await openFile(page, bytes)
		const plain = await letterBox(opened, 'P')
		await seed(opened, { shapes: [postIt('P', 100, 100, 200, 200, 'Plan')] })
		const same = await letterBox(opened, 'P')
		expect(plain?.y).toBeCloseTo(same?.y ?? Number.NaN, 3)
		await select(opened, 'P')
		await opened.keyboard.press('Enter')
		await expect(opened.getByTestId('text-toolbar')).toBeVisible()
		await expect(opened.getByTestId('text-valign')).toHaveCount(0)
	})
})

test.describe('The text color can be a document color', () => {
	const SKY = [{ slot: 2, hex: '#336699' }]
	const docSwatch = (page: Page) => page.getByTestId('doc-color-2')

	test('Choosing a document color colors the text', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 200, 200, 300, 250, 'One\n\nTwo\n\nThree')],
			documentColors: SKY,
		})
		await select(page, 'P')
		await openTextColorMenu(page)
		await docSwatch(page).click()
		await expect(colorMenu(page)).toHaveCount(0)
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#336699'))
		expect(await readShape(page, 'P')).toMatchObject({
			textColor: '#336699',
			colorRefs: { textColor: 2 },
		})
	})

	test('Choosing a document color for the text is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'G', kind: 'crewGovernance', x: 200, y: 300, w: 452, h: 44, text: 'Ops' }],
			documentColors: SKY,
		})
		const automatic = await textColorOf(page, 'G')
		await select(page, 'G')
		await openTextColorMenu(page)
		await docSwatch(page).click()
		await expect.poll(() => textColorOf(page, 'G')).toBe(rgb('#336699'))
		await undo(page)
		await expect.poll(() => textColorOf(page, 'G')).toBe(automatic)
		const undone = await readShape(page, 'G')
		expect(undone).not.toHaveProperty('textColor')
		expect(undone).not.toHaveProperty('colorRefs')
		await redo(page)
		await expect.poll(() => textColorOf(page, 'G')).toBe(rgb('#336699'))
		expect(await readShape(page, 'G')).toMatchObject({ colorRefs: { textColor: 2 } })
	})

	test('Automatic drops the reference of the text color', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...postIt('P', 200, 200, 300, 250, 'Plan'),
					textColor: '#336699',
					colorRefs: { textColor: 2 },
				},
			],
			documentColors: SKY,
		})
		await select(page, 'P')
		await chooseTextColor(page, 'automatic')
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#1f1f1f'))
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#1f1f1f'))
		const shape = await readShape(page, 'P')
		expect(shape).not.toHaveProperty('textColor')
		expect(shape).not.toHaveProperty('colorRefs')
	})

	test('The referenced text color is marked', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...freeText('X', 300, 200, { text: 'Note' }),
					textColor: '#336699',
					colorRefs: { textColor: 2 },
				},
			],
			documentColors: SKY,
		})
		await select(page, 'X')
		await openTextColorMenu(page)
		expect(await pressed(page, 'color')).toEqual(['doc-color-2'])
	})

	test('A document color chosen while editing shows at once', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 200, 200, 300, 250)], documentColors: SKY })
		await openText(page, 'P')
		await page.keyboard.type('Plan')
		await openTextColorMenu(page)
		await docSwatch(page).click()
		await expect.poll(() => textColorOfEditor(page)).toBe(rgb('#336699'))
		await expect(page.getByTestId('text-editor-input')).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('text-editor-input')).toHaveCount(0)
		expect(await readShape(page, 'P')).toMatchObject({
			text: 'Plan',
			textColor: '#336699',
			colorRefs: { textColor: 2 },
		})
	})
})
