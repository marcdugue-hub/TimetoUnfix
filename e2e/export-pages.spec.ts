import { expect, test } from '@playwright/test'
import {
	allPagesCheckbox,
	bar,
	exportConfirm,
	exportDialog,
	openEditor,
	openExport,
	pagesNamed,
	readDocument,
	seed,
} from './helpers'

/**
 * The export of the pages of a document (change `pages-export`): the displayed page by default,
 * every page with the All pages checkbox, one file each, named after the document and the page.
 */

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The All pages checkbox exports every page, one file each', () => {
	test('The checkbox is off by default', async ({ page }) => {
		await seed(
			page,
			pagesNamed(
				['A', 'B'],
				[[bar('A1', undefined, 100, 200, 300, 44)], [bar('B1', undefined, 0, 0, 300, 44)]],
			),
		)
		await openExport(page)
		await expect(allPagesCheckbox(page)).not.toBeChecked()
		await allPagesCheckbox(page).check()
		await expect(allPagesCheckbox(page)).toBeChecked()
		await exportConfirm(page).click()
		await expect(exportDialog(page)).toBeHidden()
		await openExport(page)
		await expect(allPagesCheckbox(page)).not.toBeChecked()
		// The document records no choice of pages: nothing was recorded at all (the four choices were
		// left as they started).
		expect((await readDocument(page)).export).toBeUndefined()
	})
})
