import { expect, type Page, test } from '@playwright/test'
import { centerOf, openEditor, postIt, seed, selectedIds, toScreen } from './helpers'
import { phonePage, tabletPage, tap } from './helpers/touch'

/**
 * The touch input of the board page (change `mobile-touch`, spec `touch-input`): phone and tablet
 * contexts of Chromium (design D11), fingers through `page.touchscreen` and the DevTools protocol.
 */

const notice = (page: Page) => page.getByText('View only on a phone')
const touchTools = (page: Page) => page.getByRole('toolbar', { name: 'Touch tools' })
const mainToolbar = (page: Page) => page.getByTestId('toolbar')
const palette = (page: Page) => page.getByTestId('palette')
const zoomControls = (page: Page) => page.getByTestId('zoom-controls')

/** A Post-it "P" at (200, 200), 200 by 200. */
const ONE_NOTE = { shapes: [postIt('P', 200, 200)] }

test.describe('The page knows whether it runs on a phone, a tablet or a desktop', () => {
	test('A phone shows the view-only notice and no editing toolbar', async ({ browser }) => {
		const page = await phonePage(browser)
		await expect(notice(page)).toBeVisible()
		await expect(mainToolbar(page)).toHaveCount(0)
		await expect(palette(page)).toHaveCount(0)
		await expect(zoomControls(page)).toHaveCount(0)
		await expect(touchTools(page)).toHaveCount(0)
		await page.context().close()
	})

	test('A tablet shows the touch toolbar instead of the shape palette', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		await tap(page, await toScreen(page, await centerOf(page, 'P')))
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(touchTools(page)).toBeVisible()
		for (const name of ['Post-it', 'Edit text', 'Undo', 'Redo']) {
			await expect(touchTools(page).getByRole('button', { name, exact: true })).toBeVisible()
		}
		await expect(palette(page)).toHaveCount(0)
		await expect(page.getByTestId('post-it-toolbar')).toHaveCount(0)
		await expect(notice(page)).toHaveCount(0)
		await page.context().close()
	})

	test('A desktop keeps its toolbars', async ({ page }) => {
		await openEditor(page)
		await expect(mainToolbar(page)).toBeVisible()
		await expect(palette(page)).toBeVisible()
		await expect(zoomControls(page)).toBeVisible()
		await expect(touchTools(page)).toHaveCount(0)
		await expect(notice(page)).toHaveCount(0)
	})
})
