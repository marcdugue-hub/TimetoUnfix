import { expect, test } from '@playwright/test'
import type { Document } from '../src/core-pkg/board'
import {
	armTool,
	bar,
	cardsButton,
	cardsDialog,
	click,
	editingId,
	make,
	openCards,
	openEditor,
	openPanel,
	presentationButton,
	presentationPanel,
	pressedTools,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	seed,
	selectedIds,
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
