import { expect, test } from '@playwright/test'

test.describe('Harness', () => {
	test('Board page mounts', async ({ page }) => {
		await page.goto('/?e2e=1')
		await expect(page.getByTestId('board')).toBeVisible()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		const history = await page.evaluate(() => window.__e2e?.readHistory())
		expect(history).toEqual({ undo: 0, redo: 0 })
	})
})
