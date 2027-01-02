import { join } from 'node:path'
import type { Page } from '@playwright/test'

/** A look of a screen: the default one, or the example theme of `deploy/theme/`. */
export type Look = 'default' | 'themed'

/** Writes the picture of `page` as `<TTUFX_SCREENS_DIR>/<name>[--themed].png`. */
export async function capture(page: Page, name: string, look: Look): Promise<void> {
	const dir = process.env.TTUFX_SCREENS_DIR ?? 'screenshots/local'
	await page.waitForLoadState('load')
	await page.evaluate(() => document.fonts.ready.then(() => undefined))
	const file = look === 'themed' ? `${name}--themed.png` : `${name}.png`
	await page.screenshot({ path: join(dir, file), animations: 'disabled' })
}
