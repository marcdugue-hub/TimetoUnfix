import { expect, test } from '@playwright/test'

test.describe('Harness', () => {
	test('WASM core answers', async ({ page }) => {
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__wasmProbe?.ready === true)
		const sum = await page.evaluate(() => window.__wasmProbe?.add(2, 3))
		expect(sum).toBe(5)
	})

	test('Rust type crosses the boundary', async ({ page }) => {
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__wasmProbe?.ready === true)
		const moved = await page.evaluate(() => window.__wasmProbe?.translate({ x: 1, y: 2 }, 10, 20))
		expect(moved).toEqual({ x: 11, y: 22 })
	})
})
