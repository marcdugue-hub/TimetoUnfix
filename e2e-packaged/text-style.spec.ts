import { expect, type Page, test } from '@playwright/test'
import { editorReady, launchPackaged } from './helpers/app'

/** The four bundled fonts and their CSS families, in the order of the font menu. */
const FONTS = [
	['inter', 'Inter'],
	['lora', 'Lora'],
	['caveat', 'Caveat'],
	['jetbrains-mono', 'JetBrains Mono'],
] as const

/** The first family of a computed `font-family`, without its quotes. */
function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

/**
 * Puts a Post-it with a text on the board the way a user does: choose the tile, click the board
 * (the Post-it opens for editing), type, leave. Then selects it again with a single press.
 */
async function placePostIt(page: Page): Promise<void> {
	await page.getByTestId('palette-postIt').click()
	await page.getByTestId('board').click({ position: { x: 700, y: 450 } })
	await page.getByTestId('text-editor-input').waitFor({ state: 'visible' })
	await page.keyboard.type('Plan')
	await page.keyboard.press('Escape')
	await page.getByTestId('board').click({ position: { x: 1100, y: 650 } })
	await page.getByTestId('board').click({ position: { x: 700, y: 450 } })
	await expect(page.getByTestId('post-it-toolbar')).toBeVisible()
}

test.describe('The package carries the four fonts', () => {
	test('Each font is drawn in the packaged app', async () => {
		const { app, page, problems } = await launchPackaged()
		try {
			await editorReady(page)
			await placePostIt(page)
			const text = page.locator('[data-testid^="text-"]').first()
			for (const [key, family] of FONTS) {
				await page.getByTestId('text-font').click()
				await page.getByTestId(`font-${key}`).click()
				expect(firstFamily(await text.evaluate((el) => getComputedStyle(el).fontFamily))).toBe(
					family,
				)
			}
			expect(problems).toEqual([])
		} finally {
			await app.close()
		}
	})

	test('The fonts are loaded from the application protocol', async () => {
		const { app, page, requests } = await launchPackaged()
		try {
			await editorReady(page)
			await placePostIt(page)
			for (const [key] of FONTS) {
				await page.getByTestId('text-font').click()
				await page.getByTestId(`font-${key}`).click()
			}
			const loaded = await page.evaluate(() => [
				document.fonts.check('16px "Inter"'),
				document.fonts.check('16px "Lora"'),
				document.fonts.check('16px "Caveat"'),
				document.fonts.check('16px "JetBrains Mono"'),
			])
			expect(loaded).toEqual([true, true, true, true])
			expect(requests.filter((u) => !u.startsWith('app://ttufx/'))).toEqual([])
			const fonts = requests.filter((u) => u.endsWith('.woff2'))
			expect(fonts.length).toBeGreaterThanOrEqual(14)
			expect(fonts.every((u) => u.startsWith('app://ttufx/'))).toBe(true)
		} finally {
			await app.close()
		}
	})
})
