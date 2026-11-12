import { expect, test } from '@playwright/test'
import type { Document } from '../src/core-pkg/board'
import {
	armTool,
	bar,
	cardsButton,
	cardsDialog,
	click,
	editingId,
	frame,
	frameNameCenter,
	make,
	openCards,
	openEditor,
	openPanel,
	presentationButton,
	presentationClose,
	presentationEmpty,
	presentationPanel,
	pressedTools,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	readSlides,
	seed,
	selectedIds,
	setCamera,
	slideList,
	slideNames,
	slideRows,
	undo,
} from './helpers'

/**
 * Spec `presentation` (change `presentation-sequence`): the sequence of the slides of the document
 * and the Presentation panel. Each `test.describe` is a requirement, each test one of its
 * scenarios.
 */

/** Guides off: a drag lands where the pointer says. */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The Presentation button opens the Presentation panel', () => {
	test('The button opens the panel', async ({ page }) => {
		await presentationButton(page).click()
		await expect(page.getByRole('region', { name: 'Presentation', exact: true })).toBeVisible()
		await expect(presentationButton(page)).toHaveAttribute('aria-expanded', 'true')
		await expect(presentationButton(page)).not.toHaveAttribute('aria-pressed', /.*/)
		expect(await pressedTools(page)).toEqual([])
	})

	test('A second press closes the panel', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await openPanel(page)
		await presentationButton(page).click()
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toHaveAttribute('aria-expanded', 'false')
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('The Presentation button works with the keyboard', async ({ page }) => {
		await presentationButton(page).focus()
		await page.keyboard.press('Enter')
		await expect(presentationPanel(page)).toBeVisible()
		const inside = await page.evaluate(
			() => document.activeElement?.closest('[data-testid="presentation-panel"]') != null,
		)
		expect(inside).toBe(true)
		await page.keyboard.press('Escape')
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toBeFocused()
	})

	test('Opening the panel leaves the session as it is', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		await armTool(page, 'postIt')
		const before = {
			shapes: await readShapes(page),
			camera: await readCamera(page),
			history: await readHistory(page),
		}
		await openPanel(page)
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await pressedTools(page)).toEqual(['postIt'])
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('The panel and the cards dialog replace each other', async ({ page }) => {
		await openCards(page)
		await presentationButton(page).click()
		await expect(presentationPanel(page)).toBeVisible()
		await expect(cardsDialog(page)).toBeHidden()
		await cardsButton(page).click()
		await expect(cardsDialog(page)).toBeVisible()
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toHaveAttribute('aria-expanded', 'false')
	})

	test('The button ends a text edit', async ({ page }) => {
		const id = await make(page, 'postIt', { x: 500, y: 300 })
		expect(await editingId(page)).toBe(id)
		await page.keyboard.type('Plan')
		await presentationButton(page).click()
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, id)).text).toContain('Plan')
		await expect(presentationPanel(page)).toBeVisible()
	})
})

/** A frame of 320 by 180 at (x, y), named `name`. */
function slide(id: string, x: number, y: number, name: string) {
	return frame({ id, x, y, w: 320, h: 180, name })
}

/**
 * The first page "Today" holds the frames "Intro" and "Detail", the second page "Target" holds the
 * frame "Plan" (spec `presentation`, "The panel lists the slides across the pages").
 */
function todayAndTarget(): Document {
	return {
		nextId: 100,
		shapes: [slide('A', 100, 100, 'Intro'), slide('B', 600, 100, 'Detail')],
		pages: [
			{ id: 'page-0', name: 'Today', shapes: [] },
			{ id: 'page-5', name: 'Target', shapes: [slide('C', 100, 100, 'Plan')] },
		],
	}
}

test.describe('The panel lists the slides', () => {
	test('The panel lists the slides across the pages', async ({ page }) => {
		await seed(page, todayAndTarget())
		await openPanel(page)
		expect(await readSlides(page)).toEqual([
			{ number: '1', name: 'Intro', page: 'Today' },
			{ number: '2', name: 'Detail', page: 'Today' },
			{ number: '3', name: 'Plan', page: 'Target' },
		])
	})

	test('The panel follows the document', async ({ page }) => {
		await seed(page, {
			shapes: [slide('A', 100, 100, 'Intro'), slide('B', 500, 100, 'Detail')],
			settings: FREE,
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await openPanel(page)
		expect(await slideNames(page)).toEqual(['Intro', 'Detail'])
		const at = await frameNameCenter(page, 'B')
		await page.mouse.dblclick(at.x, at.y)
		await page.keyboard.type('Plan')
		await page.keyboard.press('Enter')
		await expect.poll(() => slideNames(page)).toEqual(['Intro', 'Plan'])
		await armTool(page, 'frame')
		await click(page, { x: 300, y: 500 })
		await expect.poll(() => slideNames(page)).toEqual(['Intro', 'Plan', 'Frame 1'])
		expect((await readSlides(page)).map((s) => s.number)).toEqual(['1', '2', '3'])
		await undo(page)
		await expect.poll(() => slideNames(page)).toEqual(['Intro', 'Plan'])
	})

	test('An empty presentation says how to add a slide', async ({ page }) => {
		await openPanel(page)
		await expect(slideRows(page)).toHaveCount(0)
		await expect(presentationEmpty(page)).toHaveText(
			'No slide yet. Add a frame with the Frame tile of the palette.',
		)
	})

	test('A long list scrolls inside the panel', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		const shapes = Array.from({ length: 30 }, (_, i) =>
			slide(`F${i + 1}`, (i % 6) * 400, Math.floor(i / 6) * 300, `Slide ${i + 1}`),
		)
		await seed(page, { shapes })
		await openPanel(page)
		await expect(slideRows(page)).toHaveCount(30)
		await slideList(page).evaluate((list) => {
			list.scrollTop = list.scrollHeight
		})
		const last = slideRows(page).nth(29)
		await expect(last).toBeInViewport({ ratio: 1 })
		const panel = await presentationPanel(page).boundingBox()
		const row = await last.boundingBox()
		if (!panel || !row) throw new Error('not shown')
		expect(row.y + row.height).toBeLessThanOrEqual(panel.y + panel.height)
		expect(panel.y + panel.height).toBeLessThanOrEqual(800)
		await expect(presentationClose(page)).toBeInViewport({ ratio: 1 })
		await expect(page.getByRole('heading', { name: 'Presentation' })).toBeInViewport({ ratio: 1 })
	})
})
