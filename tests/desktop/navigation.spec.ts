import { expect, test } from '@playwright/test'
import { launch } from './helpers/app'
import { chooseMenuItem } from './helpers/menu'

/**
 * The navigation choice of the desktop app (change `mouse-wheel-zoom`, design D2): every window of
 * the app shares the renderer's storage of its profile, so a new window reads the mode chosen in
 * another one.
 */
test.describe('The navigation choice is remembered on the device', () => {
	test('Navigation is remembered in a new desktop window', async () => {
		const desktop = await launch()
		try {
			const first = desktop.page
			await first.waitForFunction(() => window.__e2e?.ready === true)
			await expect(first.getByTestId('navigation-trackpad')).toHaveAttribute('aria-pressed', 'true')
			await first.getByTestId('navigation-mouse').click()
			await expect(first.getByTestId('navigation-mouse')).toHaveAttribute('aria-pressed', 'true')

			const opened = desktop.app.waitForEvent('window')
			await chooseMenuItem(desktop.app, 'new')
			const page = await opened
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await expect(page.getByTestId('navigation-mouse')).toHaveAttribute('aria-pressed', 'true')
			await expect(page.getByTestId('navigation-trackpad')).toHaveAttribute('aria-pressed', 'false')
		} finally {
			await desktop.app.close().catch(() => undefined)
		}
	})
})
