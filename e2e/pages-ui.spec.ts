import type { Locator } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { openEditor, pageControl, pagesNamed, readCamera, seed, wheel } from './helpers'

/**
 * Spec `pages`, the controls of the pages (change `pages-ui`): the page control at the top left of
 * the board, its list, the menus of actions, the rename field, the confirmation of a deletion, and
 * the Page Up and Page Down keys. Documents of several pages are seeded; every operation of a
 * scenario is a real mouse or keyboard gesture.
 */

interface Box {
	x: number
	y: number
	width: number
	height: number
}

async function boxOf(locator: Locator): Promise<Box> {
	const box = await locator.boundingBox()
	if (!box) throw new Error('no box')
	return box
}

const overlaps = (a: Box, b: Box) =>
	a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The page control shows the current page', () => {
	test('The control shows the name of the current page', async ({ page }) => {
		const control = pageControl(page)
		await expect(control).toBeVisible()
		await expect(control).toHaveText('Page 1')
		await expect(control.locator('svg')).toHaveCount(1)
		await expect(control).toHaveAccessibleName('Page: Page 1')
		await expect(control).toHaveAttribute('aria-haspopup', 'menu')
		await expect(control).toHaveAttribute('aria-expanded', 'false')
	})

	test('The control sits at the top left of the board', async ({ page }) => {
		const control = pageControl(page)
		await expect(control).toBeVisible()
		const before = await boxOf(control)
		const bar = await boxOf(page.getByTestId('toolbar'))
		const palette = await boxOf(page.getByTestId('palette'))
		const area = await boxOf(page.getByTestId('board-area'))
		// Under the top bar, to the right of the palette, inside the board area.
		expect(before.y).toBeGreaterThanOrEqual(bar.y + bar.height)
		expect(before.x).toBeGreaterThanOrEqual(palette.x + palette.width)
		expect(before.x).toBeGreaterThanOrEqual(area.x)
		for (const group of ['file-group', 'display-group', 'palette']) {
			expect(overlaps(before, await boxOf(page.getByTestId(group))), group).toBe(false)
		}
		// At the top left: nearer the left and the top edges of the area than its middle.
		expect(before.x - area.x).toBeLessThan(40)
		expect(before.y - (bar.y + bar.height)).toBeLessThan(40)
		// A pan and a zoom move the board, not the control.
		const camera = await readCamera(page)
		await wheel(page, { x: 400, y: 400 }, { x: 120, y: 80 })
		await wheel(page, { x: 400, y: 400 }, { y: -200 }, { ctrl: true })
		expect(await readCamera(page)).not.toEqual(camera)
		expect(await boxOf(control)).toEqual(before)
	})

	test('The tooltip of the control shows the full name', async ({ page }) => {
		await seed(page, pagesNamed(['Target', 'Other']))
		await expect(pageControl(page)).toHaveText('Target')
		await pageControl(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Target')
	})

	test('The control follows the keyboard path', async ({ page }) => {
		await page.getByTestId('behavior-button').focus()
		let reached = ''
		for (let i = 0; i < 12; i++) {
			await page.keyboard.press('Tab')
			const outside = await page.evaluate(
				() => document.activeElement?.closest('[data-testid="display-group"]') === null,
			)
			if (outside) {
				reached = await page.evaluate(
					() => document.activeElement?.getAttribute('data-testid') ?? 'nothing',
				)
				break
			}
		}
		expect(reached).toBe('page-control')
	})
})
