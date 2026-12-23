import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * The screens of the Tools dialog of a page (change `page-tool-sets`, spec `review-screenshots`):
 * one test per screen and look, titled `<name> [default]` or `<name> [themed]`.
 */
const NAMES = [
	'page-tools-dialog',
	'page-tools-dialog-fr',
	'page-tools-guest',
	'page-tools-guest-fr',
] as const

for (const look of ['default', 'themed'] as const) {
	for (const name of NAMES) {
		test(`${name} [${look}]`, async () => {
			const dir = process.env.TTUFX_SCREENS_DIR ?? 'screenshots/local'
			const file = look === 'themed' ? `${name}--themed.png` : `${name}.png`
			expect(existsSync(join(dir, file)), file).toBe(true)
		})
	}
}
