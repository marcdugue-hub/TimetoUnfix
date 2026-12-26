import { expect, test } from '@playwright/test'
import {
	BASES_ONLY,
	bar,
	base,
	buildTtufx,
	buildTtufxV2,
	currentPage,
	drag,
	drawnOrder,
	eventLog,
	expectDrawnAsDocument,
	moveTo,
	openEditor,
	openFile,
	paged,
	pageList,
	postIt,
	press,
	pressEscape,
	readDocument,
	readHistory,
	redo,
	release,
	screenBox,
	seed,
	setCamera,
	switchPage,
	textBox,
	toScreen,
	undo,
	WORLD,
} from './helpers'

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The page draws what the document holds', () => {
	test('Shapes are drawn where the document says', async ({ page }) => {
		await seed(page, WORLD)
		await expectDrawnAsDocument(page)
	})

	test('The drawing follows the pointer during a drag', async ({ page }) => {
		await seed(page, WORLD)
		const before = await page.getByTestId('shape-A').boundingBox()
		const memberBefore = await page.getByTestId('shape-m1').boundingBox()
		await press(page, A_OUTLINE)
		await moveTo(page, { x: 160, y: 200 })
		const during = await page.getByTestId('shape-A').boundingBox()
		const memberDuring = await page.getByTestId('shape-m1').boundingBox()
		expect((during?.x ?? 0) - (before?.x ?? 0)).toBeCloseTo(60, 0)
		expect((memberDuring?.x ?? 0) - (memberBefore?.x ?? 0)).toBeCloseTo(60, 0)
		await release(page)
	})

	test('Overhanging member is fully visible', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), bar('wide', 'A', 40, 190, 320, 20)] })
		const wide = await page.getByTestId('shape-wide').boundingBox()
		const outline = await page.getByTestId('shape-A').boundingBox()
		expect(wide?.x).toBeLessThan(outline?.x ?? 0)
		expect((wide?.x ?? 0) + (wide?.width ?? 0)).toBeGreaterThan(
			(outline?.x ?? 0) + (outline?.width ?? 0),
		)
		// The part outside the outline is on top: the element found there is the bar itself.
		for (const doc of [
			{ x: 50, y: 200 },
			{ x: 350, y: 200 },
		]) {
			const at = await toScreen(page, doc)
			const found = await page.evaluate(
				({ x, y }) =>
					document
						.elementFromPoint(x, y)
						?.closest('[data-shape-id]')
						?.getAttribute('data-shape-id'),
				at,
			)
			expect(found).toBe('wide')
		}
	})

	test('Drawing and document stay equal after any gesture', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, A_OUTLINE, { x: 130, y: 170 })
		await expectDrawnAsDocument(page)
		await undo(page)
		await expectDrawnAsDocument(page)
		await redo(page)
		await expectDrawnAsDocument(page)
	})
})

test.describe('Deterministic gesture replay', () => {
	/** A real session: a stopped drag, a canceled drag, an undo and a redo. */
	async function playSession(page: import('@playwright/test').Page) {
		await drag(page, A_OUTLINE, B_OUTLINE)
		await press(page, B_OUTLINE)
		await moveTo(page, { x: 560, y: 240 })
		await pressEscape(page)
		await release(page)
		await undo(page)
		await redo(page)
	}

	async function state(page: import('@playwright/test').Page) {
		return { document: await readDocument(page), history: await readHistory(page) }
	}

	test('Replay reproduces a real drag', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await drag(page, A_OUTLINE, B_OUTLINE)
		const real = await state(page)
		const log = await eventLog(page)
		expect(log.length).toBeGreaterThan(3)
		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await seed(page, BASES_ONLY)
		await page.evaluate((l) => window.__e2e?.replay(l), log)
		expect(await state(page)).toEqual(real)
	})

	test('Replay is repeatable', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await drag(page, A_OUTLINE, B_OUTLINE)
		const log = await eventLog(page)
		const results = []
		for (let i = 0; i < 2; i++) {
			await seed(page, BASES_ONLY)
			await page.evaluate((l) => window.__e2e?.replay(l), log)
			results.push(await state(page))
		}
		expect(results[1]).toEqual(results[0])
	})

	test('Replay covers undo and cancel', async ({ page }) => {
		await seed(page, WORLD)
		await playSession(page)
		const real = await state(page)
		const log = await eventLog(page)
		expect(log.some((e) => e.type === 'keyDown' && e.key === 'Escape')).toBe(true)
		await seed(page, WORLD)
		await page.evaluate((l) => window.__e2e?.replay(l), log)
		expect(await state(page)).toEqual(real)
	})
})

test.describe('The page draws the text of the document', () => {
	test('The text is drawn where the document says', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 100, 100, 200, 200, 'Un **texte** court'),
				postIt('Q', 400, 150, 300, 120, '# Titre\nLe corps du texte'),
			],
		})
		for (const id of ['P', 'Q']) {
			const box = await screenBox(page, id)
			const text = await textBox(page, id)
			if (!text) throw new Error(`no text drawn for ${id}`)
			expect(text.x).toBeGreaterThanOrEqual(box.x)
			expect(text.y).toBeGreaterThanOrEqual(box.y)
			expect(text.x + text.w).toBeLessThanOrEqual(box.x + box.w + 1)
			expect(text.y + text.h).toBeLessThanOrEqual(box.y + box.h + 1)
		}
	})

	test('Text is drawn after an open', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [postIt('P', 100, 100, 240, 200, 'Un **gras** et [un lien](https://unfix.com)')],
				},
			}),
		)
		await expect(opened.getByTestId('text-P').locator('strong')).toHaveText('gras')
		await expect(opened.getByTestId('text-P').locator('a')).toHaveAttribute(
			'href',
			'https://unfix.com',
		)
		const box = await screenBox(opened, 'P')
		const text = await textBox(opened, 'P')
		expect((text?.x ?? 0) + (text?.w ?? 0)).toBeLessThanOrEqual(box.x + box.w + 1)
	})
})

test.describe('The page draws the current page only', () => {
	/** Three shapes on the first page, two on the second (`p2`). */
	const SPLIT = paged(
		[
			bar('a1', undefined, 0, 0, 300, 44),
			bar('a2', undefined, 0, 100, 300, 44),
			bar('a3', undefined, 0, 200, 300, 44),
		],
		[
			{
				id: 'p2',
				name: 'Page 2',
				shapes: [bar('b1', undefined, 400, 300, 300, 44), bar('b2', undefined, 400, 500, 300, 44)],
			},
		],
	)

	test('Only the shapes of the current page are drawn', async ({ page }) => {
		await seed(page, SPLIT)
		await switchPage(page, 'p2')
		expect(await drawnOrder(page)).toEqual(['b1', 'b2'])
		await expectDrawnAsDocument(page)
	})

	test('The drawing and the document stay equal across a switch', async ({ page }) => {
		await seed(page, SPLIT)
		// The press stays out of the band of the top edge, where the board would scroll by itself
		// (spec `board-interaction`).
		await setCamera(page, { x: 0, y: -60, zoom: 1 })
		await drag(page, { x: 150, y: 22 }, { x: 250, y: 60 })
		await expectDrawnAsDocument(page)
		await switchPage(page, 'p2')
		expect(await drawnOrder(page)).toEqual(['b1', 'b2'])
		await expectDrawnAsDocument(page)
		await switchPage(page, 'page-0')
		expect(await drawnOrder(page)).toEqual(['a1', 'a2', 'a3'])
		await expectDrawnAsDocument(page)
		await switchPage(page, 'p2')
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect(await drawnOrder(page)).toEqual(['a1', 'a2', 'a3'])
		await expectDrawnAsDocument(page)
		await redo(page)
		await expectDrawnAsDocument(page)
	})

	test('A file is drawn on its first page', async ({ page }) => {
		const file = buildTtufxV2([
			{ id: 'p1', name: 'First', shapes: [bar('a', undefined, 0, 0, 300, 44)] },
			{ id: 'p2', name: 'Second', shapes: [bar('b', undefined, 0, 100, 300, 44)] },
		])
		const opened = await openFile(page, file)
		await expect(opened.getByTestId('shape-a')).toBeVisible()
		await expect(opened.getByTestId('shape-b')).toHaveCount(0)
		expect(await pageList(opened)).toEqual({
			pages: [
				{ id: 'p1', name: 'First' },
				{ id: 'p2', name: 'Second' },
			],
			current: 'p1',
		})
	})
})
