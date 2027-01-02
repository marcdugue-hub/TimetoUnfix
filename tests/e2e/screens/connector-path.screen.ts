import { expect, test } from '@playwright/test'
import type { Document } from '../../../apps/editor/src/core-pkg/board'
import { click, curveAB, openEditor, rect, SPEC_PATH, seed, selectedIds } from '../helpers'
import { capture } from './capture'

test('connector-path [default]', async ({ page }) => {
	await openEditor(page)
	await seed(page, {
		shapes: [rect('A', 100, 100), rect('B', 380, 260), curveAB('k', SPEC_PATH)],
		settings: { nonOverlap: false, guides: false },
	} as Document)
	await click(page, { x: 289.77, y: 156.88 })
	expect(await selectedIds(page)).toEqual(['k'])
	await expect(page.locator('[data-part="path-knot"]')).toHaveCount(1)
	await expect(page.locator('[data-part="path-control"]')).toHaveCount(4)
	await expect(page.getByTestId('path-hint')).toBeVisible()
	await expect(page.getByTestId('connector-reset-path')).toBeVisible()
	await capture(page, 'connector-path', 'default')
})
