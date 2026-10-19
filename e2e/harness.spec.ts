import { expect, test } from '@playwright/test'

test.describe('Harness', () => {
	test('Editor page mounts', async ({ page }) => {
		await page.goto('/?e2e=1')
		await expect(page.getByTestId('editor-page')).toBeVisible()
		await expect(page.locator('.tl-canvas')).toBeVisible()
		const ready = await page.evaluate(() => Boolean(window.__e2e?.ready))
		expect(ready).toBe(true)
	})
})
