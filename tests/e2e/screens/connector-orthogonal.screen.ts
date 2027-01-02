import { expect, test } from '@playwright/test'
import type { Document } from '../../../apps/editor/src/core-pkg/board'
import { click, elbowAB, openEditor, rect, seed, selectedIds } from '../helpers'
import { capture } from './capture'

test('connector-orthogonal [default]', async ({ page }) => {
	await openEditor(page)
	await seed(page, {
		shapes: [
			rect('A', 100, 100),
			rect('B', 400, 300),
			elbowAB('k', [
				[370, 150],
				[370, 250],
				[370, 350],
			]),
		],
		settings: { nonOverlap: false, guides: false },
	} as Document)
	await click(page, { x: 370, y: 320 })
	expect(await selectedIds(page)).toEqual(['k'])
	await expect(page.locator('[data-part="path-knot"]')).toHaveCount(3)
	await expect(page.locator('[data-part="path-segment"]')).toHaveCount(4)
	await expect(page.getByTestId('path-hint')).toBeVisible()
	await expect(page.getByTestId('connector-reset-path')).toBeVisible()
	await capture(page, 'connector-orthogonal', 'default')
})
