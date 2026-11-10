import { expect, test } from '@playwright/test'
import { openEditor } from './helpers'

/**
 * Spec `connectors` (change `connectors-model`): the connector kind, its ends and anchors, its two
 * routes, its look, how it follows its elements and how it moves. There is no gesture to draw one
 * yet: the tests seed a document (`connector()` of `helpers/fixtures.ts`) or open a file.
 */

test.describe('The connector is a free element of the table', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The table holds the connector', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const d = kinds.find((x) => x.key === 'connector')
		expect(d).toBeDefined()
		expect(d?.inPalette).toBe(false)
		expect(d?.layer).toBe(100)
		expect(d?.role).toMatchObject({ contained: false, contains: false, hit: 'line' })
		expect(d?.style.shadow).toBe(false)
		expect(d?.rotatable).toBe(false)
		expect(d?.resize).toBeUndefined()
		expect(d?.text).toBeUndefined()
		expect(d?.legendHeading).toBeUndefined()
	})

	test('The connectable kinds are marked in the table', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const connectable = (key: string) => kinds.find((d) => d.key === key)?.connectable
		for (const d of kinds.filter((x) =>
			['base', 'turf', 'crew', 'forum', 'shape'].includes(x.family),
		)) {
			expect(d.connectable, d.key).toBe(true)
		}
		for (const key of ['image', 'postIt', 'text', 'card']) expect(connectable(key), key).toBe(true)
		for (const d of kinds.filter((x) => ['person', 'annotation', 'teaming'].includes(x.family))) {
			expect(d.connectable, d.key).toBe(false)
		}
		for (const key of ['legend', 'connector']) expect(connectable(key), key).toBe(false)
	})

	test('The palette offers no connector', async ({ page }) => {
		await expect(page.getByTestId('palette')).toBeVisible()
		await expect(page.getByTestId('palette-connector')).toHaveCount(0)
		const tiles = await page
			.getByTestId('palette')
			.locator('button[data-testid^="palette-"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
		expect(tiles.some((t) => t.includes('connector'))).toBe(false)
	})
})
