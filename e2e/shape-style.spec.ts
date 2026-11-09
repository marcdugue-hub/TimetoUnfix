import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
import {
	bar,
	click,
	drag,
	editingId,
	moveTo,
	openEditor,
	postIt,
	press,
	readShape,
	release,
	screenBox,
	seed,
	selectedIds,
	textPoint,
	toScreen,
} from './helpers'

/**
 * Spec `shapes` (change `shape-style`): the shape style bar of the free shapes, its controls, the
 * transparent fill, the thickness, the stroke style, the corner radius, the selection of several
 * shapes and undo.
 */

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** A free shape of `kind` in the box given, with the fields given, for a seed. */
function free(
	id: string,
	kind: string,
	x: number,
	y: number,
	w: number,
	h: number,
	fields: Partial<Shape> = {},
): Shape {
	return { id, kind, x, y, w, h, ...fields } as Shape
}

const styleBar = (page: Page): Locator => page.getByTestId('shape-style-toolbar')

/** The test ids of the controls of the bar, in order. */
async function controls(page: Page): Promise<(string | null)[]> {
	return styleBar(page)
		.locator('button, input')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

async function barBox(page: Page) {
	const box = await styleBar(page).boundingBox()
	if (!box) throw new Error('the shape style bar is not drawn')
	return box
}

/** The test id of the element that has the keyboard focus. */
async function focused(page: Page): Promise<string> {
	return page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')
}

/** Presses Tab until the element of the test id has the focus. */
async function tabTo(page: Page, testId: string): Promise<void> {
	for (let i = 0; i < 40; i++) {
		if ((await focused(page)) === testId) return
		await page.keyboard.press('Tab')
	}
	expect(await focused(page)).toBe(testId)
}

test.describe('Selecting free shapes shows the shape style bar', () => {
	test('The style bar appears for a selected rectangle', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		expect(await controls(page)).toEqual([
			'shape-stroke',
			'shape-fill',
			'shape-no-fill',
			'shape-thickness',
			'shape-dash',
			'shape-radius',
		])
		expect(await selectedIds(page)).toEqual(['R'])
		const anchor = await screenBox(page, 'R')
		const box = await barBox(page)
		expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
		expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
	})

	test('The style bar appears for each free shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 100, 300, 160, 100),
				free('D', 'shapeDiamond', 400, 300, 140, 100),
				free('T', 'shapeTriangle', 700, 300, 120, 104),
			],
		})
		for (const at of [
			{ x: 180, y: 350 },
			{ x: 470, y: 350 },
			{ x: 760, y: 370 },
		]) {
			await click(page, at)
			await expect(styleBar(page)).toBeVisible()
			await expect(page.getByTestId('shape-radius')).toHaveCount(0)
		}
	})

	test('The style bar appears for several free shapes', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 200, 300, 160, 100),
				free('T', 'shapeTriangle', 500, 300, 120, 104),
			],
		})
		await click(page, { x: 280, y: 350 })
		await click(page, { x: 560, y: 370 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['O', 'T'])
		await expect(styleBar(page)).toBeVisible()
		const palette = await page.getByTestId('composition-palette').boundingBox()
		if (!palette) throw new Error('no composition palette')
		const box = await barBox(page)
		const bottom = (await toScreen(page, { x: 0, y: 404 })).y
		expect(box.y).toBeGreaterThanOrEqual(bottom + 12 - 1)
		const overlap =
			box.x < palette.x + palette.width &&
			palette.x < box.x + box.width &&
			box.y < palette.y + palette.height &&
			palette.y < box.y + box.height
		expect(overlap).toBe(false)
	})

	test('The style bar is not shown for a mixed selection', async ({ page }) => {
		await seed(page, {
			shapes: [free('R', 'shapeRect', 200, 300, 160, 100), postIt('P', 600, 300)],
		})
		await click(page, { x: 280, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		await click(page, { x: 700, y: 400 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'P'])
		await expect(styleBar(page)).toHaveCount(0)
	})

	test('The style bar is not shown for another kind', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 100, 100, 452, 44),
				postIt('P', 100, 300),
				{ id: 'I', kind: 'image', x: 600, y: 300, w: 200, h: 100 } as Shape,
			],
		})
		for (const at of [
			{ x: 300, y: 120 },
			{ x: 200, y: 400 },
			{ x: 700, y: 350 },
		]) {
			await click(page, at)
			expect((await selectedIds(page)).length).toBe(1)
			await expect(styleBar(page)).toHaveCount(0)
		}
	})

	test('The radius slider shows only with a rectangle', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 200, 300, 160, 100),
				free('R', 'shapeRect', 500, 300, 160, 100),
			],
		})
		await click(page, { x: 280, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		await expect(page.getByTestId('shape-radius')).toHaveCount(0)
		await click(page, { x: 580, y: 350 }, { shift: true })
		await expect(page.getByTestId('shape-radius')).toHaveCount(1)
	})

	test('The style bar goes under the shapes when there is no room', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 10, 160, 100)] })
		await click(page, { x: 380, y: 60 })
		await expect(styleBar(page)).toBeVisible()
		const anchor = await screenBox(page, 'R')
		const box = await barBox(page)
		expect(box.y).toBeGreaterThanOrEqual(anchor.y + anchor.h + 12 - 1)
		const board = await page.getByTestId('board').boundingBox()
		expect(box.y + box.height).toBeLessThanOrEqual((board?.y ?? 0) + (board?.height ?? 0))
	})

	test('The style bar hides during a drag and follows the shape', async ({ page }) => {
		await seed(page, { shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100)] })
		await click(page, { x: 370, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		await press(page, { x: 370, y: 350 })
		await moveTo(page, { x: 470, y: 380 })
		await expect(styleBar(page)).toHaveCount(0)
		await release(page)
		await expect(styleBar(page)).toBeVisible()
		const anchor = await screenBox(page, 'D')
		const box = await barBox(page)
		expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
		expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
	})

	test('The style bar hides while the text is open', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		const at = await toScreen(page, { x: 380, y: 350 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('O')
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
		await expect(styleBar(page)).toHaveCount(0)
		await page.keyboard.press('Escape')
		await expect(styleBar(page)).toBeVisible()
	})

	test('A press on the style bar keeps the selection', async ({ page }) => {
		await seed(page, { shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)] })
		await click(page, { x: 360, y: 370 })
		await expect(styleBar(page)).toBeVisible()
		const box = await barBox(page)
		// The padding of the bar, left of its first button.
		await page.mouse.move(box.x + 2, box.y + box.height / 2)
		await page.mouse.down()
		await page.mouse.move(box.x + 42, box.y + box.height / 2, { steps: 8 })
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['T'])
		expect(await readShape(page, 'T')).toMatchObject({ x: 300, y: 300 })
		await expect(styleBar(page)).toBeVisible()
	})

	test('The style bar works with the keyboard', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		await tabTo(page, 'shape-stroke')
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('color-palette')).toBeVisible()
		await expect(page.getByTestId('shape-stroke')).toHaveAttribute('aria-expanded', 'true')
	})

	test('The style bar has no visible word', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		const all = styleBar(page).locator('button, input')
		const n = await all.count()
		expect(n).toBe(6)
		for (let i = 0; i < n; i++) {
			const control = all.nth(i)
			const label = ((await control.getAttribute('aria-label')) ?? '').trim()
			expect(label, `${i}`).not.toBe('')
			await control.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label)
		}
		await page.mouse.move(5, 5)
		await expect(page.getByRole('tooltip')).toHaveCount(0)
		const buttons = styleBar(page).locator('button')
		for (let i = 0; i < (await buttons.count()); i++)
			expect(((await buttons.nth(i).innerText()) ?? '').trim()).toBe('')
		// The only text of the bar is the number of the radius.
		expect((await styleBar(page).innerText()).trim()).toBe('4')
	})

	test('The style bar holds the reset button of a moved text box', async ({ page }) => {
		await seed(page, {
			shapes: [free('R', 'shapeRect', 300, 300, 160, 100, { text: '::center:: Plan' })],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 310, y: 310 })
		await expect(styleBar(page)).toBeVisible()
		await expect(styleBar(page).getByTestId('reset-text-box')).toHaveCount(0)
		await click(page, await textPoint(page, 'R'))
		const at = await textPoint(page, 'R')
		await drag(page, at, { x: at.x, y: at.y - 30 })
		expect(await selectedIds(page)).toEqual(['R'])
		await expect(styleBar(page).getByTestId('reset-text-box')).toHaveCount(1)
		expect((await controls(page)).at(-1)).toBe('reset-text-box')
	})
})
