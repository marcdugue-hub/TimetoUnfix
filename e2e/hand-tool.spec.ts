import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	click,
	drag,
	editingId,
	editorText,
	openEditor,
	postIt,
	readDocument,
	readHistory,
	seed,
	undo,
	WORLD,
} from './helpers'

/**
 * The permanent Hand tool (change `hand-tool`): the Hand toggle of the zoom cluster, the H and V
 * keys, a primary drag that pans. Each `test.describe` is a requirement, each test one of its
 * scenarios. The cursor is the computed style of the element under a client point, as in
 * `e2e/navigation.spec.ts`.
 */

test.use({ locale: 'en-US' })

/** A point of the outline of the Base A of `WORLD`. */
const A_OUTLINE = { x: 100, y: 200 }

const handToggle = (page: Page) => page.getByTestId('hand-tool')
const laserToggle = (page: Page) => page.getByTestId('laser-tile')
const tooltip = (page: Page) => page.getByRole('tooltip')

function overlap(
	a: { x: number; y: number; width: number; height: number },
	b: { x: number; y: number; width: number; height: number },
): boolean {
	return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

test.describe('The cluster holds the Hand toggle', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The Hand toggle is not pressed by default', async ({ page }) => {
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
		expect(((await handToggle(page).textContent()) ?? '').trim()).toBe('')
		await expect(handToggle(page).locator('svg')).toHaveCount(1)
		await expect(handToggle(page).locator('svg')).toBeVisible()
	})

	test('The Hand toggle shows its pressed state', async ({ page }) => {
		await handToggle(page).click()
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await expect(page.getByTestId('palette').locator('button[aria-pressed="true"]')).toHaveCount(0)
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('The Hand toggle works from the keyboard', async ({ page }) => {
		await handToggle(page).focus()
		await page.keyboard.press('Enter')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await page.keyboard.press('Enter')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('A tooltip names the Hand toggle', async ({ page }) => {
		await handToggle(page).hover()
		await expect(tooltip(page)).toHaveText('Hand (H)')
	})

	test('The Hand toggle adds no undo step', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(130)
		expect((await readHistory(page)).undo).toBe(1)
		await handToggle(page).click()
		await handToggle(page).click()
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(100)
	})

	test('The text toolbar stays clear of the cluster with the Hand toggle', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 900, 0, 200, 700, 'Alpha')],
			settings: { nonOverlap: true },
		})
		await click(page, { x: 1000, y: 350 })
		await page.keyboard.press('Enter')
		const bar = page.getByTestId('text-toolbar')
		await expect(bar).toBeVisible()
		const drawn = await bar.boundingBox()
		const hand = await handToggle(page).boundingBox()
		const laser = await laserToggle(page).boundingBox()
		if (!drawn || !hand || !laser) throw new Error('the toolbar or the toggles are not drawn')
		expect(overlap(drawn, hand)).toBe(false)
		expect(overlap(drawn, laser)).toBe(false)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Alpha')
	})
})
