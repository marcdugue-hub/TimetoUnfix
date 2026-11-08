import { expect, test } from '@playwright/test'
import {
	allPagesCheckbox,
	bar,
	buildTtufxV2,
	confirmExportAll,
	exportConfirm,
	exportDialog,
	openEditor,
	openExport,
	openFile,
	pagesNamed,
	readDocument,
	seed,
	setExportChoices,
	setProperties,
	svgText,
	switchPage,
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

test.describe('The displayed page is exported by default', () => {
	test('One page is exported by default', async ({ page }) => {
		await seed(
			page,
			pagesNamed(
				['Page 1', 'Page 2', 'Page 3'],
				[
					[{ id: 'G', kind: 'crewGovernance', x: 0, y: 0, w: 400, h: 44 }],
					[{ id: 'F', kind: 'forumMarket', x: 0, y: 0, w: 300, h: 300 }],
					[{ id: 'P', kind: 'crewPlatform', x: 0, y: 0, w: 400, h: 44 }],
				],
			),
		)
		await setProperties(page, { title: 'Plan' })
		await switchPage(page, 'p2')
		await openExport(page)
		await setExportChoices(page, { format: 'svg' })
		const files = await confirmExportAll(page, 1)
		expect(files.map((f) => f.name)).toEqual(['Plan.svg'])
		const text = svgText(files[0] as (typeof files)[number])
		expect(text).toContain('data-shape-id="F"')
		expect(text).toContain('data-kind="forumMarket"')
		expect(text).not.toContain('data-shape-id="G"')
		expect(text).not.toContain('data-shape-id="P"')
	})

	test('The default export is named after the document only', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufxV2([
				{ id: 'p1', name: 'Today', shapes: [bar('A', undefined, 100, 200, 300, 44)] },
				{ id: 'p2', name: 'Target', shapes: [bar('B', undefined, 0, 0, 300, 44)] },
			]),
			'workshop.ttufx',
		)
		await switchPage(opened, 'p2')
		await openExport(opened)
		await setExportChoices(opened, { format: 'png' })
		const files = await confirmExportAll(opened, 1)
		expect(files.map((f) => f.name)).toEqual(['workshop.png'])
	})
})
