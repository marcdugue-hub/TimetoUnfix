import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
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
	readShape,
	rect,
	seed,
	selectedIds,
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
