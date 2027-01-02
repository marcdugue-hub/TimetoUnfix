import { expect, test } from '@playwright/test'
import { launch } from './helpers/app'

test.describe('The test hook never exists in a release', () => {
	test('A normal start has no hook', async () => {
		const { app, page } = await launch({ hook: false })
		try {
			// Wait for the editor itself to be drawn, then ask for the hook.
			await expect(page.locator('svg').first()).toBeVisible()
			expect(await page.evaluate(() => window.__e2e)).toBeUndefined()
			expect(page.url()).not.toContain('e2e')
		} finally {
			await app.close()
		}
	})

	test('The test launch setting gives the hook', async () => {
		const { app, page } = await launch({ hook: true })
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			expect(await page.evaluate(() => window.__e2e?.ready)).toBe(true)
		} finally {
			await app.close()
		}
	})
})
