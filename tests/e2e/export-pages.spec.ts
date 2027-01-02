import { expect, type Page, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import {
	allPagesCheckbox,
	bar,
	base,
	buildTtufxV2,
	click,
	confirmExportAll,
	createPage,
	createShape,
	currentPage,
	drawnOrder,
	type ExportChoices,
	exportButton,
	exportCancel,
	exportConfirm,
	exportDialog,
	exportMessage,
	exportSize,
	formatOption,
	frame,
	NO_SHADOWS,
	openEditor,
	openExport,
	openFile,
	PNG_SIGNATURE,
	pageControl,
	paged,
	pagedWithBackgrounds,
	pageIds,
	pagesNamed,
	pixelsOf,
	pngSize,
	postIt,
	readCamera,
	readDocument,
	readHistory,
	readShapes,
	redo,
	scaleOption,
	scopeOption,
	seed,
	selectedIds,
	setExportChoices,
	setProperties,
	svgFacts,
	svgQuery,
	svgText,
	switchPage,
	undo,
	wheel,
} from './helpers'
import type { SavedFile } from './helpers/files'

/** Opens the dialog, sets the choices, checks All pages, confirms and collects `count` files. */
async function exportAllPages(
	page: Page,
	choices: Partial<ExportChoices>,
	count: number,
): Promise<SavedFile[]> {
	await openExport(page)
	await setExportChoices(page, choices)
	await allPagesCheckbox(page).check()
	return confirmExportAll(page, count)
}

/** A Crew bar of 300 by 44 at a place. */
const crewBar = (id: string, x = 0, y = 0) => bar(id, undefined, x, y, 300, 44)

/** The text of the file at a position. */
const textOf = (files: SavedFile[], index: number) => svgText(files[index] as SavedFile)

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

	test('All pages give one file per page', async ({ page }) => {
		await seed(
			page,
			pagesNamed(['Today', 'Target', 'Detail'], [[crewBar('A')], [crewBar('B')], [crewBar('C')]]),
		)
		await setProperties(page, { title: 'Plan' })
		const files = await exportAllPages(page, { format: 'svg' }, 3)
		expect(files.map((f) => f.name)).toEqual([
			'Plan-Today.svg',
			'Plan-Target.svg',
			'Plan-Detail.svg',
		])
		for (const [index] of files.entries()) {
			const facts = await svgFacts(page, textOf(files, index))
			expect(facts.parsed).toBe(true)
			expect(facts.root).toBe('svg')
		}
	})

	test('Each file carries only the shapes of its page', async ({ page }) => {
		await seed(
			page,
			pagesNamed(
				['Page 1', 'Page 2'],
				[
					[{ id: 'G', kind: 'crewGovernance', x: 0, y: 0, w: 452, h: 44 }],
					[{ id: 'F', kind: 'forumMarket', x: 0, y: 0, w: 300, h: 300 }],
				],
			),
		)
		const files = await exportAllPages(page, { format: 'svg' }, 2)
		const first = textOf(files, 0)
		const second = textOf(files, 1)
		expect(await svgQuery(page, first, '[data-shape-id="G"] [fill="#5abdfa"]')).not.toHaveLength(0)
		expect(await svgQuery(page, first, '[data-kind="forumMarket"]')).toHaveLength(0)
		expect(
			await svgQuery(page, second, '[data-shape-id="F"][data-kind="forumMarket"]'),
		).toHaveLength(1)
		expect(await svgQuery(page, second, '[data-kind="crewGovernance"]')).toHaveLength(0)
	})

	test('Each file has the box of its own page', async ({ page }) => {
		await seed(page, {
			...pagesNamed(['Page 1', 'Page 2'], [[crewBar('A', 100, 200)], [crewBar('B', 0, 0)]]),
			settings: NO_SHADOWS,
		})
		const files = await exportAllPages(page, { format: 'svg' }, 2)
		expect((await svgFacts(page, textOf(files, 0))).viewBox).toBe('68 168 364 108')
		expect((await svgFacts(page, textOf(files, 1))).viewBox).toBe('-32 -32 364 108')
	})

	test('The choices apply to every page', async ({ page }) => {
		await seed(page, {
			...pagesNamed(
				['Page 1', 'Page 2'],
				[[crewBar('A', 100, 200)], [bar('B', undefined, 0, 0, 500, 44)]],
			),
			settings: NO_SHADOWS,
		})
		const files = await exportAllPages(page, { format: 'png', scale: 2, background: false }, 2)
		expect(files.map((f) => f.name)).toEqual(['TimeToUnfix-Page 1.png', 'TimeToUnfix-Page 2.png'])
		expect(pngSize((files[0] as SavedFile).bytes)).toEqual({ w: 728, h: 216 })
		expect(pngSize((files[1] as SavedFile).bytes)).toEqual({ w: 1128, h: 216 })
		for (const file of files) {
			const [corner] = await pixelsOf(page, file.bytes, [{ x: 0, y: 0 }])
			expect(corner?.a).toBe(0)
		}
	})

	test('An empty page gives no file', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B', 'C'], [[crewBar('A1')], [], [crewBar('C1')]]))
		await setProperties(page, { title: 'Plan' })
		const files = await exportAllPages(page, { format: 'svg' }, 2)
		expect(files.map((f) => f.name)).toEqual(['Plan-A.svg', 'Plan-C.svg'])
	})

	test('A page of frames only gives no file', async ({ page }) => {
		await seed(
			page,
			pagesNamed(['A', 'B'], [[crewBar('A1')], [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })]]),
		)
		await setProperties(page, { title: 'Plan' })
		const files = await exportAllPages(page, { format: 'svg' }, 1)
		expect(files.map((f) => f.name)).toEqual(['Plan-A.svg'])
	})

	test('All pages with one page gives one named file', async ({ page }) => {
		await seed(page, { shapes: [crewBar('A')] })
		await setProperties(page, { title: 'Plan' })
		const files = await exportAllPages(page, { format: 'svg' }, 1)
		expect(files.map((f) => f.name)).toEqual(['Plan-Page 1.svg'])
	})

	test('Web: the files are downloaded one after the other', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B'], [[crewBar('A1')], [crewBar('B1')]]))
		await setProperties(page, { title: 'Plan' })
		const files = await exportAllPages(page, { format: 'png' }, 2)
		expect(files.map((f) => f.name)).toEqual(['Plan-A.png', 'Plan-B.png'])
		await expect(exportDialog(page)).toBeHidden()
	})

	/** Three pages: the Base `A` on the first, the Crew bar `C` on `p2`, the Crew bar `D` on `p3`. */
	const THREE = paged(
		[base('A', 100, 100)],
		[
			{ id: 'p2', name: 'Page 2', shapes: [bar('C', undefined, 600, 600, 300, 44)] },
			{ id: 'p3', name: 'Page 3', shapes: [bar('D', undefined, 600, 400, 300, 44)] },
		],
	)

	test('Exporting all pages changes nothing', async ({ page }) => {
		await seed(page, THREE)
		await switchPage(page, 'p2')
		await click(page, { x: 750, y: 622 })
		expect(await selectedIds(page)).toEqual(['C'])
		await wheel(page, { x: 300, y: 300 }, { y: -200 }, { ctrl: true })
		const camera = await readCamera(page)
		expect(camera.zoom).not.toBe(1)
		const doc = await readDocument(page)
		const history = await readHistory(page)
		const title = await page.title()
		await expect(pageControl(page)).toContainText('Page 2')
		await exportAllPages(page, { format: 'svg' }, 3)
		expect(await currentPage(page)).toBe('p2')
		await expect(pageControl(page)).toContainText('Page 2')
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await readCamera(page)).toEqual(camera)
		expect(await readDocument(page)).toEqual(doc)
		expect(await readHistory(page)).toEqual(history)
		expect(await page.title()).toBe(title)
		expect(await drawnOrder(page)).toEqual(['C'])
	})

	test('Exporting all pages is not an undo step', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		expect(await readShapes(page)).toHaveLength(1)
		await exportAllPages(page, { format: 'svg' }, 2)
		await undo(page)
		expect(await currentPage(page)).toBe('p2')
		expect(await readShapes(page)).toEqual([])
		expect(await readHistory(page)).toMatchObject({ undo: 0, redo: 1 })
		// Nothing of the export is left to undo, and the redo step of the creation is kept.
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		await redo(page)
		expect(await readShapes(page)).toHaveLength(1)
	})

	test('A file of the set that cannot be written is reported', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B'], [[crewBar('A1')], [crewBar('B1')]]))
		await setProperties(page, { title: 'Plan' })
		// The web host downloads through a blob address: make it fail for the second SVG file only.
		await page.evaluate(() => {
			const original = URL.createObjectURL.bind(URL)
			let svgs = 0
			URL.createObjectURL = (object: Blob | MediaSource) => {
				if (object instanceof Blob && object.type === 'image/svg+xml') {
					svgs += 1
					if (svgs === 2) throw new Error('no space')
				}
				return original(object)
			}
		})
		const before = await readDocument(page)
		const downloads: string[] = []
		page.on('download', (d) => downloads.push(d.suggestedFilename()))
		await openExport(page)
		// A choice that differs from the start, which a written export would record.
		await setExportChoices(page, { format: 'svg', background: false })
		await allPagesCheckbox(page).check()
		await exportConfirm(page).click()
		await expect(exportDialog(page)).toBeHidden()
		await expect(page.getByRole('alert')).toHaveText('Plan-B.svg: The export could not be written.')
		expect(downloads).toEqual(['Plan-A.svg'])
		const after = await readDocument(page)
		expect(after).toEqual(before)
		expect(after.export).toBeUndefined()
	})

	test('Exporting all pages records the choices', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B'], [[crewBar('A1')], [crewBar('B1')]]))
		await exportAllPages(page, { format: 'png', scale: 4 }, 2)
		await openExport(page)
		await expect(formatOption(page, 'png')).toBeChecked()
		await expect(scaleOption(page, 4)).toBeChecked()
		await expect(allPagesCheckbox(page)).not.toBeChecked()
	})
})

test.describe('The files of all pages are named after the document and the page', () => {
	/** A document titled "Plan" whose pages carry these names, each with a Crew bar. */
	const titled = async (page: Page, names: string[]) => {
		await seed(
			page,
			pagesNamed(
				names,
				names.map((_, i) => [crewBar(`S${i}`)]),
			),
		)
		await setProperties(page, { title: 'Plan' })
	}

	test('The page part of the name is cleaned', async ({ page }) => {
		await titled(page, ['Today', 'Q1/Q2: plan?'])
		const files = await exportAllPages(page, { format: 'png' }, 2)
		expect(files.map((f) => f.name)).toEqual(['Plan-Today.png', 'Plan-Q1-Q2- plan-.png'])
	})

	test('A document without a title names its pages after its file', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufxV2([
				{ id: 'p1', name: 'Today', shapes: [crewBar('A')] },
				{ id: 'p2', name: 'Target', shapes: [crewBar('B')] },
			]),
			'team.ttufx',
		)
		const files = await exportAllPages(opened, { format: 'svg' }, 2)
		expect(files.map((f) => f.name)).toEqual(['team-Today.svg', 'team-Target.svg'])
	})

	test('A page name that collides gets a numeric suffix', async ({ page }) => {
		await titled(page, ['Target', 'Target', 'Detail'])
		const files = await exportAllPages(page, { format: 'svg' }, 3)
		expect(files.map((f) => f.name)).toEqual([
			'Plan-Target.svg',
			'Plan-Target-2.svg',
			'Plan-Detail.svg',
		])
	})

	test('Names that differ only by case collide', async ({ page }) => {
		await titled(page, ['Target', 'TARGET'])
		const files = await exportAllPages(page, { format: 'svg' }, 2)
		expect(files.map((f) => f.name)).toEqual(['Plan-Target.svg', 'Plan-TARGET-2.svg'])
	})

	test('A suffix skips the names already given', async ({ page }) => {
		await titled(page, ['Target', 'Target-2', 'Target', 'Target'])
		const files = await exportAllPages(page, { format: 'svg' }, 4)
		expect(files.map((f) => f.name)).toEqual([
			'Plan-Target.svg',
			'Plan-Target-2.svg',
			'Plan-Target-3.svg',
			'Plan-Target-4.svg',
		])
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

test.describe('A page too large for a PNG stops the export of all pages', () => {
	/** A small Crew bar on the first page (current), and a second page "Wide" of 5 000 by 3 000. */
	const seedWide = (page: Page) =>
		seed(page, {
			...pagesNamed(
				['Small', 'Wide'],
				[[crewBar('A', 100, 200)], [bar('W', undefined, 0, 0, 5000 - 64, 3000 - 64)]],
			),
			settings: NO_SHADOWS,
		})

	/** Opens the dialog, checks All pages, chooses PNG x4 and presses Export: the message shows. */
	const pressTooLarge = async (page: Page, downloads: string[]) => {
		page.on('download', (d) => downloads.push(d.suggestedFilename()))
		await openExport(page)
		await allPagesCheckbox(page).check()
		await setExportChoices(page, { format: 'png', scale: 4 })
		// The displayed page is small: the dialog shows no message before the press.
		await expect(exportMessage(page)).toHaveCount(0)
		await exportConfirm(page).click()
		const alert = page.getByRole('alert')
		await expect(alert).toContainText('Wide')
		await expect(alert).toContainText('too large')
	}

	test('A page too large stops the export', async ({ page }) => {
		await seedWide(page)
		const before = await readDocument(page)
		const downloads: string[] = []
		await pressTooLarge(page, downloads)
		await expect(exportDialog(page)).toBeVisible()
		await expect(exportConfirm(page)).toBeDisabled()
		await page.waitForTimeout(500)
		expect(downloads).toEqual([])
		expect(await readDocument(page)).toEqual(before)
	})

	test('A smaller scale clears the message of a page', async ({ page }) => {
		await seedWide(page)
		const downloads: string[] = []
		await pressTooLarge(page, downloads)
		await scaleOption(page, 2).check()
		await expect(page.getByRole('alert')).toHaveCount(0)
		await expect(exportConfirm(page)).toBeEnabled()
		const files = await confirmExportAll(page, 2)
		expect(files.map((f) => f.name)).toEqual(['TimeToUnfix-Small.png', 'TimeToUnfix-Wide.png'])
		expect(pngSize((files[1] as SavedFile).bytes)).toEqual({ w: 10000, h: 6000 })
	})

	// The requirement also clears the message on a change of the checkbox (no scenario of its own).
	test('The All pages checkbox clears the message of a page', async ({ page }) => {
		await seedWide(page)
		const downloads: string[] = []
		await pressTooLarge(page, downloads)
		await allPagesCheckbox(page).uncheck()
		await expect(page.getByRole('alert')).toHaveCount(0)
		await expect(exportConfirm(page)).toBeEnabled()
		const files = await confirmExportAll(page, 1)
		expect(files.map((f) => f.name)).toEqual(['TimeToUnfix.png'])
	})

	test('The SVG format exports a large page', async ({ page }) => {
		await seedWide(page)
		const downloads: string[] = []
		await pressTooLarge(page, downloads)
		await formatOption(page, 'svg').check()
		await expect(page.getByRole('alert')).toHaveCount(0)
		const files = await confirmExportAll(page, 2)
		expect(files.map((f) => f.name)).toEqual(['TimeToUnfix-Small.svg', 'TimeToUnfix-Wide.svg'])
	})
})

test.describe('The Export dialog opened on an empty page exports the other pages', () => {
	/** The message the dialog shows while its choices give no file (change `export-empty-page`). */
	const emptyMessage = (page: Page) => page.getByTestId('export-empty-message')

	/** The pages "A" with a Crew bar and "B" with no shape, "B" current. */
	const onEmptyPage = async (page: Page, rest: Partial<Document> = {}) => {
		await seed(page, { ...pagesNamed(['A', 'B'], [[crewBar('A1', 100, 200)], []]), ...rest })
		await switchPage(page, 'p2')
		expect(await readShapes(page)).toEqual([])
	}

	test('The dialog opens on an empty page and says there is nothing to export', async ({
		page,
	}) => {
		await onEmptyPage(page)
		const downloads: string[] = []
		page.on('download', (d) => downloads.push(d.suggestedFilename()))
		await exportButton(page).click()
		await expect(exportDialog(page)).toBeVisible()
		await expect(scopeOption(page, 'page')).toBeChecked()
		await expect(allPagesCheckbox(page)).not.toBeChecked()
		await expect(allPagesCheckbox(page)).toBeEnabled()
		await expect(emptyMessage(page)).toHaveText('Nothing to export')
		await expect(emptyMessage(page)).toHaveAttribute('role', 'alert')
		await expect(exportConfirm(page)).toBeDisabled()
		await exportConfirm(page).click({ force: true })
		await page.keyboard.press('Enter')
		await page.waitForTimeout(500)
		expect(downloads).toEqual([])
		await expect(exportDialog(page)).toBeVisible()
		await formatOption(page, 'png').check()
		await expect(exportSize(page)).toHaveCount(0)
		await expect(emptyMessage(page)).toHaveText('Nothing to export')
		await expect(exportConfirm(page)).toBeDisabled()
		expect(await currentPage(page)).toBe('p2')
	})

	test('Unchecking All pages brings the message back', async ({ page }) => {
		await onEmptyPage(page)
		await openExport(page)
		await expect(emptyMessage(page)).toBeVisible()
		await allPagesCheckbox(page).check()
		await expect(emptyMessage(page)).toHaveCount(0)
		await expect(exportConfirm(page)).toBeEnabled()
		await allPagesCheckbox(page).uncheck()
		await expect(emptyMessage(page)).toHaveText('Nothing to export')
		await expect(exportConfirm(page)).toBeDisabled()
	})

	test('The empty page message follows the language', async ({ page }) => {
		await onEmptyPage(page, { language: 'fr' })
		await exportButton(page).click()
		await expect(emptyMessage(page)).toHaveText('Rien à exporter')
		await exportCancel(page).click()
		await expect(exportDialog(page)).toBeHidden()
		await onEmptyPage(page, { language: 'en' })
		await exportButton(page).click()
		await expect(emptyMessage(page)).toHaveText('Nothing to export')
	})

	test('A page of frames only exports one of its frames', async ({ page }) => {
		await seed(
			page,
			pagesNamed(
				['A', 'B'],
				[
					[crewBar('A1', 100, 200)],
					[frame({ id: 'F', x: 0, y: 0, w: 1280, h: 720, name: 'Intro' })],
				],
			),
		)
		await setProperties(page, { title: 'Plan' })
		await switchPage(page, 'p2')
		await openExport(page)
		await expect(emptyMessage(page)).toHaveText('Nothing to export')
		await expect(exportConfirm(page)).toBeDisabled()
		await scopeOption(page, 'frame').check()
		await expect(emptyMessage(page)).toHaveCount(0)
		await expect(exportConfirm(page)).toBeEnabled()
		await setExportChoices(page, { format: 'svg' })
		const files = await confirmExportAll(page, 1)
		expect(files.map((f) => f.name)).toEqual(['Plan-Intro.svg'])
		const text = textOf(files, 0)
		expect((await svgFacts(page, text)).viewBox).toBe('0 0 1280 720')
		expect(await svgQuery(page, text, '[data-shape-id]')).toHaveLength(0)
		expect(text).not.toContain('stroke-dasharray="6 4"')
		expect(text).not.toContain('Intro')
	})

	test('All pages from an empty page gives the files of the other pages', async ({ page }) => {
		await seed(
			page,
			pagesNamed(
				['A', 'B', 'C'],
				[
					[{ id: 'G', kind: 'crewGovernance', x: 0, y: 0, w: 452, h: 44 }],
					[],
					[{ id: 'F', kind: 'forumMarket', x: 0, y: 0, w: 300, h: 300 }],
				],
			),
		)
		await setProperties(page, { title: 'Plan' })
		await switchPage(page, 'p2')
		expect(await readShapes(page)).toEqual([])
		await openExport(page)
		await setExportChoices(page, { format: 'svg' })
		await allPagesCheckbox(page).check()
		await expect(emptyMessage(page)).toHaveCount(0)
		await expect(exportConfirm(page)).toBeEnabled()
		const files = await confirmExportAll(page, 2)
		expect(files.map((f) => f.name)).toEqual(['Plan-A.svg', 'Plan-C.svg'])
		const first = textOf(files, 0)
		const second = textOf(files, 1)
		expect(await svgQuery(page, first, '[data-shape-id="G"] [fill="#5abdfa"]')).not.toHaveLength(0)
		expect(await svgQuery(page, first, '[data-kind="forumMarket"]')).toHaveLength(0)
		expect(
			await svgQuery(page, second, '[data-shape-id="F"][data-kind="forumMarket"]'),
		).toHaveLength(1)
		expect(await svgQuery(page, second, '[data-kind="crewGovernance"]')).toHaveLength(0)
		expect(await currentPage(page)).toBe('p2')
		await expect(pageControl(page)).toContainText('B')
	})

	test('All pages as PNG from an empty page', async ({ page }) => {
		await seed(page, {
			...pagesNamed(['A', 'B', 'C'], [[crewBar('A1', 100, 200)], [crewBar('B1', 0, 0)], []]),
			settings: NO_SHADOWS,
		})
		await setProperties(page, { title: 'Plan' })
		await switchPage(page, 'p3')
		expect(await readShapes(page)).toEqual([])
		await openExport(page)
		await allPagesCheckbox(page).check()
		await setExportChoices(page, { format: 'png', scale: 2 })
		const files = await confirmExportAll(page, 2)
		expect(files.map((f) => f.name)).toEqual(['Plan-A.png', 'Plan-B.png'])
		for (const file of files) {
			expect([...file.bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE)
			// The box of each page is its Crew bar of 300 by 44 with the margin of 32: 364 by 108.
			expect(pngSize(file.bytes)).toEqual({ w: 728, h: 216 })
		}
		expect(await currentPage(page)).toBe('p3')
	})

	test('Exporting from an empty page is not an undo step', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		expect(await readShapes(page)).toHaveLength(1)
		const first = await currentPage(page)
		await createPage(page)
		const second = await currentPage(page)
		expect(second).not.toBe(first)
		expect(await readShapes(page)).toEqual([])
		const history = await readHistory(page)
		const files = await exportAllPages(page, { format: 'svg' }, 1)
		expect(files.map((f) => f.name)).toEqual(['TimeToUnfix-Page 1.svg'])
		expect(await readHistory(page)).toEqual(history)
		expect(await currentPage(page)).toBe(second)
		await undo(page)
		expect(await pageIds(page)).toEqual([first])
		expect(await currentPage(page)).toBe(first)
		expect(await readShapes(page)).toHaveLength(1)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		expect(await readHistory(page)).toMatchObject({ undo: 0, redo: 2 })
	})
})

test.describe('The Background of a file is the background color of its page', () => {
	test('Every page of an export of all pages has its own color', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds(
				[crewBar('C', 100, 100)],
				[{ id: 'p2', name: 'Page 2', shapes: [postIt('P', 100, 100, 200, 200)] }],
				['#ffe2df'],
				{ settings: NO_SHADOWS },
			),
		)
		const files = await exportAllPages(page, { format: 'svg', background: true, grid: false }, 2)
		const fills = []
		for (const file of files) {
			const [rect] = await svgQuery(page, svgText(file), '[data-part="export-background"]')
			fills.push(rect?.attrs.fill)
		}
		expect(fills).toEqual(['#ffe2df', '#f2f2f2'])
	})
})
