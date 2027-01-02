import { expect, test } from '@playwright/test'

/**
 * The favicon of the web build (spec `desktop-packaging`, "The icon is shown where the application
 * shows one", change `app-icon`, design D7).
 */
test.describe('The icon is shown where the application shows one', () => {
	test('The web build declares the favicon', async ({ page }) => {
		const problems: string[] = []
		page.on('console', (m) => {
			if (m.type() === 'error') problems.push(`console: ${m.text()}`)
		})
		page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
		page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`))

		await page.goto('/')
		await page.getByTestId('palette-baseStronglyAligned').waitFor({ state: 'visible' })

		// The head declares one icon link, and the address it names is an SVG image.
		const link = page.locator('head link[rel~="icon"]')
		await expect(link).toHaveCount(1)
		const href = await link.getAttribute('href')
		expect(href).toBeTruthy()
		const response = await page.request.get(new URL(href ?? '', page.url()).toString())
		expect(response.status()).toBe(200)
		expect(response.headers()['content-type']).toContain('image/svg+xml')
		expect(await response.text()).toContain('<title>TimeToUnfix</title>')
		expect(problems).toEqual([])
	})
})
