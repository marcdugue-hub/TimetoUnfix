import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Settings, Shape, TextSizes } from '../../apps/editor/src/core-pkg/board'
import {
	applyProperties,
	avatar,
	base,
	click,
	connector,
	editingId,
	exportAs,
	fontSizeOf,
	freeText,
	labelFrame,
	letterBox,
	make,
	openEditor,
	openProperties,
	postIt,
	readShape,
	rect,
	seed,
	selectedIds,
	sizeRow,
	svgQuery,
	svgText,
	toScreen,
	typeRowSize,
} from './helpers'

/**
 * Change `text-size-defaults`, spec `text-style`: the size the document gives to each family of
 * elements, drawn on the board, in the open editor and in the exports. The sizes are seeded in the
 * document through the hook; the Properties dialog that writes them is tested in
 * `document-properties.spec.ts`.
 */

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** The settings of a new document, with the text sizes given. */
function sized(textSizes: TextSizes): Settings {
	return {
		nonOverlap: true,
		memberNonOverlap: true,
		scaleMembers: true,
		shadows: true,
		grid: false,
		snap: false,
		guides: true,
		textSizes,
	}
}

/** A shape of `kind` holding `text`, at (x, y) with its size. */
function labelled(id: string, kind: string, text: string, b: [number, number, number, number]) {
	const [x, y, w, h] = b
	return { id, kind, x, y, w, h, text } satisfies Shape
}

/** A Governance Crew C holding `text`, alone on the board. */
const crew = (text: string, extra: Partial<Shape> = {}): Shape => ({
	...labelled('C', 'crewGovernance', text, [150, 200, 303, 44]),
	...extra,
})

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

/** The size a shape's text is drawn at in an exported SVG of the page. */
async function exportedSize(page: Page, svg: string, id: string): Promise<string | undefined> {
	const [node] = await svgQuery(page, svg, `[data-shape-id="${id}"] .rich-text`)
	return node?.attrs['data-fontsize']
}

const field = (page: Page) => page.getByTestId('text-size-input')
const minus = (page: Page) => page.getByTestId('text-size-minus')
const auto = (page: Page) => page.getByTestId('text-size-auto')

/** Selects the only shape at a document point. */
async function select(page: Page, at: { x: number; y: number }, id: string): Promise<void> {
	await click(page, at)
	expect(await selectedIds(page)).toEqual([id])
	await expect(field(page)).toBeVisible()
}

const EIGHT = 'a\nb\nc\nd\ne\nf\ng\nh'

test.describe('The document gives a text size to each family of elements', () => {
	const flowchartSymbols = [
		['shapeStart', { x: 350, y: 300 }, 'Begin'],
		['shapeSubprocess', { x: 650, y: 300 }, 'Work'],
	] as const

	test('Both flowchart labels take the Free shapes size', async ({ page }) => {
		await openProperties(page)
		await expect(sizeRow(page, 'shapeLabel')).toContainText('Free shapes')
		await typeRowSize(page, 'shapeLabel', '28')
		await applyProperties(page)
		for (const [kind, at, label] of flowchartSymbols) {
			await expect(page.getByTestId(`palette-${kind}`)).toBeVisible()
			const id = await make(page, kind, at)
			await page.keyboard.press('Enter')
			await expect.poll(() => editingId(page)).toBe(id)
			await page.keyboard.type(label)
			await page.keyboard.press('Escape')
			expect(await fontSizeOf(page, id)).toBe(28)
			const shape = await readShape(page, id)
			expect(shape.fontSize).toBeUndefined()
			const frame = await labelFrame(page, id)
			expect(frame.x + frame.w / 2).toBeCloseTo(at.x, 3)
			if (kind === 'shapeStart') expect(frame.y).toBeGreaterThan(shape.y + shape.h)
			else expect(frame.y + frame.h / 2).toBeCloseTo(at.y, 3)
		}
	})

	test('Default flowchart labels draw at the Free shapes default size', async ({ page }) => {
		const drawn: Record<string, number | null> = {}
		const kinds = [
			['shapeStart', { x: 350, y: 300 }],
			['shapeSubprocess', { x: 650, y: 300 }],
			['shapeRect', { x: 950, y: 300 }],
		] as const
		for (const [kind, at] of kinds) {
			const id = await make(page, kind, at)
			await page.keyboard.press('Enter')
			await expect.poll(() => editingId(page)).toBe(id)
			await page.keyboard.type('Go')
			await page.keyboard.press('Escape')
			drawn[kind] = await fontSizeOf(page, id)
			expect((await readShape(page, id)).fontSize).toBeUndefined()
			if (kind === 'shapeStart') {
				const shape = await readShape(page, id)
				expect((await labelFrame(page, id)).y).toBeGreaterThan(shape.y + shape.h)
			}
		}
		expect(drawn).toEqual({ shapeStart: 16, shapeSubprocess: 16, shapeRect: 16 })
	})

	test('Individual flowchart label sizes override the family', async ({ page }) => {
		const ids: string[] = []
		for (const [kind, at, label] of flowchartSymbols) {
			await expect(page.getByTestId(`palette-${kind}`)).toBeVisible()
			const id = await make(page, kind, at)
			ids.push(id)
			await page.keyboard.press('Enter')
			await expect.poll(() => editingId(page)).toBe(id)
			await page.keyboard.type(label)
			await field(page).fill('20')
			await field(page).press('Enter')
			await page.keyboard.press('Escape')
			expect(await fontSizeOf(page, id)).toBe(20)
		}
		await openProperties(page)
		await expect(sizeRow(page, 'shapeLabel')).toContainText('Free shapes')
		await typeRowSize(page, 'shapeLabel', '28')
		await applyProperties(page)
		for (const id of ids) {
			expect(await fontSizeOf(page, id)).toBe(20)
			await openText(page, id)
			await auto(page).click()
			await page.keyboard.press('Escape')
			expect(await fontSizeOf(page, id)).toBe(28)
			expect((await readShape(page, id)).fontSize).toBeUndefined()
		}
	})

	test('A new document gives no family size', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 100, 100),
				crew('Ops'),
				{ ...rect('R', 800, 100), text: 'Go' },
				avatar('V', 1000, 500, { text: 'Alice' }),
			],
		})
		expect(await fontSizeOf(page, 'P')).toBe(72)
		expect(await fontSizeOf(page, 'C')).toBe(14)
		expect(await fontSizeOf(page, 'R')).toBe(16)
		expect(await fontSizeOf(page, 'V')).toBe(8)
	})

	test('An avatar with its own size keeps it', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...avatar('A', 300, 300, { text: 'Alice' }), fontSize: 20 },
				avatar('B', 600, 300, { text: 'Bob' }),
			],
			settings: sized({ avatarName: 12 }),
		})
		expect(await fontSizeOf(page, 'A')).toBe(20)
		expect(await fontSizeOf(page, 'B')).toBe(12)
		expect((await readShape(page, 'A')).fontSize).toBe(20)
		expect((await readShape(page, 'B')).fontSize).toBeUndefined()
	})

	test('Base and Turf titles at 20 impose 20', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...base('S', 100, 100, 416, 400, { kind: 'baseStronglyAligned' }), text: 'Sales' },
				labelled('T', 'turfTeamOfTeams', 'Core', [700, 100, 393, 112]),
			],
			settings: sized({ baseTitle: 20 }),
		})
		expect(await fontSizeOf(page, 'S')).toBe(20)
		expect(await fontSizeOf(page, 'T')).toBe(20)
		expect((await readShape(page, 'S')).fontSize).toBeUndefined()
		expect((await readShape(page, 'T')).fontSize).toBeUndefined()
	})

	test('A title too big for its box overflows visibly', async ({ page }) => {
		await seed(page, {
			shapes: [
				labelled('T', 'turfTeamOfTeams', 'Customer onboarding and retention', [300, 200, 393, 112]),
			],
			settings: sized({ baseTitle: 60 }),
		})
		expect(await fontSizeOf(page, 'T')).toBe(60)
		const overflow = await page
			.getByTestId('text-T')
			.evaluate((el) => getComputedStyle(el).overflow)
		expect(overflow).toBe('visible')
		const turf = await page.getByTestId('shape-T').locator('[data-part="body"]').boundingBox()
		const letters = await letterBox(page, 'T')
		expect(turf).not.toBeNull()
		expect(letters).not.toBeNull()
		if (!turf || !letters) return
		expect(letters.y + letters.h).toBeGreaterThan(turf.y + turf.height)
		expect((await readShape(page, 'T')).h).toBe(112)
	})

	test('Crew titles reach every Crew type', async ({ page }) => {
		const shapes = [
			labelled('V', 'crewBar', 'Pay', [100, 100, 452, 44]),
			labelled('K', 'crewCapability', 'Data', [100, 300, 136, 128]),
			labelled('F', 'forumRegional', 'EU', [400, 300, 143, 226]),
		]
		await seed(page, { shapes })
		const fitted = await fontSizeOf(page, 'F')
		await seed(page, { shapes, settings: sized({ crewTitle: 20 }) })
		expect(await fontSizeOf(page, 'V')).toBe(20)
		expect(await fontSizeOf(page, 'K')).toBe(20)
		expect(await fontSizeOf(page, 'F')).toBe(fitted)
	})

	test('Post-its at 30 grow', async ({ page }) => {
		// The file holds the Post-it at the height the Apply gave it (the Apply is tested in
		// `document-properties.spec.ts`): its text is drawn at 30 and fits in it.
		await seed(page, {
			shapes: [postIt('P', 300, 100, 200, 420, EIGHT)],
			settings: sized({ postIt: 30 }),
		})
		expect(await fontSizeOf(page, 'P')).toBe(30)
		const body = await page.getByTestId('shape-P').boundingBox()
		const letters = await letterBox(page, 'P')
		if (!body || !letters) throw new Error('nothing drawn')
		expect(letters.y + letters.h).toBeLessThanOrEqual(body.y + body.height)
	})

	test('A free text takes its family size', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('X', 300, 300, { text: 'Plan' })],
			settings: sized({ freeText: 30 }),
		})
		expect(await fontSizeOf(page, 'X')).toBe(30)
		// Leaving its text gives it the height of its one line at 30.
		await openText(page, 'X')
		expect(await editorFontSize(page)).toBe(30)
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		await expect.poll(async () => (await readShape(page, 'X')).h).toBeCloseTo(39, 1)
	})

	test('A new element takes its family size', async ({ page }) => {
		await seed(page, { shapes: [], settings: sized({ postIt: 30 }) })
		const id = await make(page, 'postIt', { x: 400, y: 300 })
		await expect.poll(() => editingId(page)).toBe(id)
		await page.keyboard.type('Plan')
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		expect(await fontSizeOf(page, id)).toBe(30)
		expect((await readShape(page, id)).fontSize).toBeUndefined()
	})

	test('The toolbar placeholder shows the family size', async ({ page }) => {
		await seed(page, { shapes: [crew('Ops')], settings: sized({ crewTitle: 20 }) })
		await select(page, { x: 300, y: 222 }, 'C')
		await expect(field(page)).toHaveValue('')
		await expect(field(page)).toHaveAttribute('placeholder', '20')
		await expect(auto(page)).toHaveAttribute('aria-pressed', 'true')
	})

	test('Minus starts from the family size', async ({ page }) => {
		await seed(page, { shapes: [crew('Ops')], settings: sized({ crewTitle: 20 }) })
		await select(page, { x: 300, y: 222 }, 'C')
		await minus(page).click()
		await expect.poll(async () => (await readShape(page, 'C')).fontSize).toBe(19)
		expect(await fontSizeOf(page, 'C')).toBe(19)
	})

	test('Auto goes back to the family size', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 300, 200, 200, 200, 'Plan'), fontSize: 24 }],
			settings: sized({ postIt: 30 }),
		})
		await select(page, { x: 400, y: 300 }, 'P')
		expect(await fontSizeOf(page, 'P')).toBe(24)
		await auto(page).click()
		await expect.poll(async () => (await readShape(page, 'P')).fontSize).toBeUndefined()
		expect(await fontSizeOf(page, 'P')).toBe(30)
	})

	test('A connector label takes its family size', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...connector('k', { x: 200, y: 150 }, { x: 460, y: 150 }, 'straight'), text: 'Yes' },
			],
			settings: sized({ connectorLabel: 20 }),
		})
		expect(await fontSizeOf(page, 'k')).toBe(20)
	})

	test('The export draws the family sizes', async ({ page }) => {
		await seed(page, {
			shapes: [avatar('V', 600, 400, { text: 'Alice' }), crew('Ops')],
			settings: sized({ avatarName: 12, crewTitle: 20 }),
		})
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		expect(await exportedSize(page, svg, 'V')).toBe('12')
		expect(await exportedSize(page, svg, 'C')).toBe('20')
	})
})

test.describe('The effective text size of an element follows one rule', () => {
	test('The family size is drawn the same on the board, in the editor and in the export', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [postIt('P', 300, 200, 200, 200, 'Plan')],
			settings: sized({ postIt: 30 }),
		})
		expect(await fontSizeOf(page, 'P')).toBe(30)
		await openText(page, 'P')
		expect(await editorFontSize(page)).toBe(30)
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		expect(await fontSizeOf(page, 'P')).toBe(30)
		expect((await readShape(page, 'P')).fontSize).toBeUndefined()
		const svg = svgText(await exportAs(page, { format: 'svg' }))
		expect(await exportedSize(page, svg, 'P')).toBe('30')
	})
})
