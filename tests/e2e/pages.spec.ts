import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	allPagesCheckbox,
	applyProperties,
	bar,
	base,
	behaviorSwitch,
	boardBackground,
	chooseBackground,
	click,
	confirmExportAll,
	connector,
	createPage,
	createShape,
	currentPage,
	curveAB,
	deletePage,
	drag,
	drawnOrder,
	duplicatePage,
	elbowAB,
	exportAs,
	fillProperties,
	frame,
	openEditor,
	openExport,
	openFile,
	openProperties,
	pageAction,
	pageBackgrounds,
	pageCreateRow,
	paged,
	pagedWithBackgrounds,
	pageIds,
	pageList,
	pageNames,
	pageShapes,
	pagesNamed,
	postIt,
	press,
	pressBehaviorSwitch,
	propertiesTitle,
	readCamera,
	readDocument,
	readFrames,
	readGrid,
	readGuides,
	readHistory,
	readSequence,
	readShapes,
	rect,
	redo,
	release,
	renamePage,
	reorderPage,
	SPEC_PATH,
	saveFile,
	seed,
	selectAllShortcut,
	selectedIds,
	svgText,
	switchPage,
	textColorOf,
	toScreen,
	undo,
	wheel,
} from './helpers'

/**
 * Spec `pages` (change `pages-model`). The page operations go through the test hook, because the
 * controls belong to `pages-ui`; every other gesture of a test is a real mouse or keyboard
 * gesture.
 */

const ids = (shapes: Shape[]) => shapes.map((s) => s.id)

/** The Base `A` on the first page, the Crew bar `C` on the second (`p2`). */
const TWO = paged(
	[base('A', 100, 100)],
	[{ id: 'p2', name: 'Page 2', shapes: [bar('C', undefined, 600, 600, 300, 44)] }],
)

/**
 * Three pages: `A` on the first, `C` on the second (`p2`), `D` on the third (`p3`), each within
 * the visible board at the default camera.
 */
const THREE = paged(
	[base('A', 100, 100)],
	[
		{ id: 'p2', name: 'Page 2', shapes: [bar('C', undefined, 600, 600, 300, 44)] },
		{ id: 'p3', name: 'Page 3', shapes: [bar('D', undefined, 600, 400, 300, 44)] },
	],
)

/** A point inside the Base `A` of the fixtures, away from its outline. */
const IN_A = { x: 130, y: 200 }

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('A document holds an ordered list of pages', () => {
	test('A new document holds one page', async ({ page }) => {
		await openEditor(page, '&starter=1')
		const list = await pageList(page)
		expect(list.pages).toHaveLength(1)
		expect(list.pages[0]?.name).toBe('Page 1')
		expect(list.current).toBe(list.pages[0]?.id)
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['baseStronglyAligned'])
	})

	test('A document is never without a page', async ({ page }) => {
		await seed(page, TWO)
		await deletePage(page, 'p2')
		await deletePage(page, 'page-0')
		expect(await pageIds(page)).toEqual(['page-0'])
		expect(ids(await readShapes(page))).toEqual(['A'])
	})

	test('A setting belongs to the document', async ({ page }) => {
		await seed(page, TWO)
		await createPage(page)
		await pressBehaviorSwitch(page, 'grid-toggle')
		await switchPage(page, 'page-0')
		await expect(await behaviorSwitch(page, 'grid-toggle')).toHaveAttribute('aria-checked', 'true')
		expect((await readGrid(page)).display).not.toBe('none')
	})

	test('The properties belong to the document', async ({ page }) => {
		await seed(page, TWO)
		await switchPage(page, 'p2')
		await openProperties(page)
		await fillProperties(page, { title: 'Plan 2027' })
		await applyProperties(page)
		await switchPage(page, 'page-0')
		await openProperties(page)
		await expect(propertiesTitle(page)).toHaveValue('Plan 2027')
	})

	test('A shape belongs to one page', async ({ page }) => {
		await seed(page, paged([], []))
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		await createPage(page)
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		const second = await currentPage(page)
		expect((await pageShapes(page, 'page-0')).map((s) => s.kind)).toEqual(['baseStronglyAligned'])
		expect((await pageShapes(page, second)).map((s) => s.kind)).toEqual(['crewBar'])
	})
})

test.describe('A page name is free text with a default', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, THREE)
	})

	test('A name is trimmed', async ({ page }) => {
		await renamePage(page, 'p2', '  Target  ')
		expect((await pageNames(page))[1]).toBe('Target')
	})

	test('A long name is cut at 80 characters', async ({ page }) => {
		const long = 'abcdefghij'.repeat(10)
		await renamePage(page, 'p2', long)
		expect((await pageNames(page))[1]).toBe(long.slice(0, 80))
	})

	test('An empty name gives the default', async ({ page }) => {
		await renamePage(page, 'p3', 'Target')
		await renamePage(page, 'p3', '')
		expect((await pageNames(page))[2]).toBe('Page 3')
	})

	test('A name of spaces gives the default', async ({ page }) => {
		await renamePage(page, 'page-0', 'Target')
		await renamePage(page, 'page-0', '   ')
		expect((await pageNames(page))[0]).toBe('Page 1')
	})

	test('Two pages may share a name', async ({ page }) => {
		await renamePage(page, 'p2', 'Target')
		await renamePage(page, 'p3', 'Target')
		expect(await pageNames(page)).toEqual(['Page 1', 'Target', 'Target'])
		expect(ids(await pageShapes(page, 'p2'))).toEqual(['C'])
		expect(ids(await pageShapes(page, 'p3'))).toEqual(['D'])
	})

	test('Characters are counted, not bytes', async ({ page }) => {
		const accented = 'é'.repeat(80)
		await renamePage(page, 'p2', accented)
		expect((await pageNames(page))[1]).toBe(accented)
	})
})

test.describe('Creating a page', () => {
	test('A created page is last, current and empty', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], []))
		await click(page, IN_A)
		expect(await selectedIds(page)).toEqual(['A'])
		await createPage(page)
		const list = await pageList(page)
		expect(list.pages).toHaveLength(2)
		expect(list.current).toBe(list.pages[1]?.id)
		expect(await readShapes(page)).toEqual([])
		expect(await selectedIds(page)).toEqual([])
	})

	test('A created page is named by its position', async ({ page }) => {
		await seed(page, paged([], []))
		await createPage(page)
		await createPage(page)
		expect(await pageNames(page)).toEqual(['Page 1', 'Page 2', 'Page 3'])
	})

	test('A created page can be given a name', async ({ page }) => {
		await seed(page, paged([], []))
		await createPage(page, 'Target')
		expect((await pageNames(page))[1]).toBe('Target')
	})

	test('A created page is framed on the origin', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], []))
		await wheel(page, { x: 300, y: 300 }, { y: -200 }, { ctrl: true })
		await wheel(page, { x: 300, y: 300 }, { x: 120, y: 60 })
		const first = await readCamera(page)
		expect(first).not.toEqual({ x: 0, y: 0, zoom: 1 })
		await createPage(page)
		expect(await readCamera(page)).toEqual({ x: 0, y: 0, zoom: 1 })
		await switchPage(page, 'page-0')
		expect(await readCamera(page)).toEqual(first)
	})

	test('Creating is ignored during a gesture', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], []))
		await press(page, IN_A)
		await createPage(page)
		await release(page)
		expect(await pageIds(page)).toEqual(['page-0'])
	})
})

test.describe('Renaming a page', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, THREE)
	})

	test('Renaming changes only the name', async ({ page }) => {
		await click(page, IN_A)
		const before = await readDocument(page)
		const camera = await readCamera(page)
		await renamePage(page, 'p2', 'Target')
		expect(await pageNames(page)).toEqual(['Page 1', 'Target', 'Page 3'])
		expect(await currentPage(page)).toBe('page-0')
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readCamera(page)).toEqual(camera)
		const after = await readDocument(page)
		expect(after.shapes).toEqual(before.shapes)
		expect(after.pages?.[1]?.shapes).toEqual(before.pages?.[1]?.shapes)
	})

	test('The same name changes nothing', async ({ page }) => {
		await renamePage(page, 'page-0', 'Page 1')
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		expect(await pageNames(page)).toEqual(['Page 1', 'Page 2', 'Page 3'])
	})

	test('An unknown page is ignored', async ({ page }) => {
		await renamePage(page, 'no-such-page', 'Target')
		expect(await pageNames(page)).toEqual(['Page 1', 'Page 2', 'Page 3'])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})
})

test.describe('Deleting a page', () => {
	test('Deleting the current page shows the previous one', async ({ page }) => {
		await seed(page, THREE)
		await switchPage(page, 'p2')
		await deletePage(page, 'p2')
		expect(await pageIds(page)).toEqual(['page-0', 'p3'])
		expect(await currentPage(page)).toBe('page-0')
		expect(ids(await readShapes(page))).toEqual(['A'])
		await expect(page.getByTestId('shape-A')).toBeVisible()
		await expect(page.getByTestId('shape-C')).toHaveCount(0)
	})

	test('Deleting the first page shows the next one', async ({ page }) => {
		await seed(page, TWO)
		await deletePage(page, 'page-0')
		expect(await pageIds(page)).toEqual(['p2'])
		expect(await currentPage(page)).toBe('p2')
		expect(ids(await readShapes(page))).toEqual(['C'])
	})

	test('Deleting another page keeps the current page', async ({ page }) => {
		await seed(page, THREE)
		await switchPage(page, 'p3')
		await click(page, { x: 750, y: 422 })
		await wheel(page, { x: 300, y: 300 }, { x: 0, y: 80 })
		const camera = await readCamera(page)
		await deletePage(page, 'page-0')
		expect(await currentPage(page)).toBe('p3')
		expect(ids(await readShapes(page))).toEqual(['D'])
		expect(await selectedIds(page)).toEqual(['D'])
		expect(await readCamera(page)).toEqual(camera)
	})

	test('Deleting a page deletes its shapes', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		await switchPage(page, 'page-0')
		await deletePage(page, 'p2')
		const doc = await readDocument(page)
		expect(ids(doc.shapes)).toEqual(['A'])
		expect((doc.pages ?? []).flatMap((p) => p.shapes ?? [])).toEqual([])
	})

	test('The last page cannot be deleted', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], []))
		await deletePage(page, 'page-0')
		expect(await pageIds(page)).toEqual(['page-0'])
		expect(ids(await readShapes(page))).toEqual(['A'])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		expect(await page.title()).toBe('TimeToUnfix')
	})
})

test.describe('Duplicating a page', () => {
	/** A Base `B` and a Crew bar `C` inside it, on the first page "Today". */
	const TODAY = {
		...paged([base('B', 100, 100, 416, 400), bar('C', 'B', 150, 200, 300, 44)], []),
	}

	test.beforeEach(async ({ page }) => {
		await seed(page, TODAY)
		await renamePage(page, 'page-0', 'Today')
	})

	test('A duplicate has the same shapes under new ids', async ({ page }) => {
		await duplicatePage(page, 'page-0')
		const list = await pageList(page)
		expect(list.pages).toHaveLength(2)
		expect(list.current).toBe(list.pages[1]?.id)
		const copies = await readShapes(page)
		const originals = await pageShapes(page, 'page-0')
		expect(copies.map((s) => [s.kind, s.x, s.y, s.w, s.h])).toEqual(
			originals.map((s) => [s.kind, s.x, s.y, s.w, s.h]),
		)
		for (const c of copies) expect(ids(originals)).not.toContain(c.id)
		expect(copies[1]?.parent).toBe(copies[0]?.id)
	})

	test('A duplicate is named after its original', async ({ page }) => {
		await duplicatePage(page, 'page-0', 'Today copy')
		expect(await pageNames(page)).toEqual(['Today', 'Today copy'])
	})

	test('A duplicate without a name is named in English', async ({ page }) => {
		await duplicatePage(page, 'page-0')
		expect(await pageNames(page)).toEqual(['Today', 'Today copy'])
	})

	test('The duplicate is current and the original is untouched', async ({ page }) => {
		await selectAllShortcut(page)
		expect(await selectedIds(page)).toEqual(['B', 'C'])
		const before = await readDocument(page)
		await duplicatePage(page, 'page-0')
		expect(await currentPage(page)).not.toBe('page-0')
		expect(await selectedIds(page)).toEqual([])
		expect(await readCamera(page)).toEqual({ x: 0, y: 0, zoom: 1 })
		expect(await pageShapes(page, 'page-0')).toEqual(before.shapes)
		await switchPage(page, 'page-0')
		expect(await selectedIds(page)).toEqual(['B', 'C'])
	})

	test('The groups of a duplicate are new groups', async ({ page }) => {
		await seed(
			page,
			paged(
				[
					{ ...bar('P', undefined, 100, 100, 300, 44), group: 'g' },
					{ ...bar('Q', undefined, 100, 300, 300, 44), group: 'g' },
				],
				[],
				{ groups: [{ id: 'g' }] },
			),
		)
		await duplicatePage(page, 'page-0')
		const doc = await readDocument(page)
		expect(doc.groups).toHaveLength(1)
		const copy = doc.groups?.[0]?.id
		expect(copy).not.toBe('g')
		expect(doc.shapes.map((s) => s.group)).toEqual([copy, copy])
	})

	test('A duplicate keeps the order', async ({ page }) => {
		await seed(
			page,
			paged(
				[
					base('s1', 0, 0, 416, 400),
					bar('s2', undefined, 900, 0, 300, 44),
					bar('s3', undefined, 900, 100, 300, 44),
					postIt('s4', 900, 300),
					postIt('s5', 1200, 300),
				],
				[],
			),
		)
		const originals = await readShapes(page)
		await duplicatePage(page, 'page-0')
		expect((await readShapes(page)).map((s) => [s.kind, s.x, s.y])).toEqual(
			originals.map((s) => [s.kind, s.x, s.y]),
		)
	})
})

test.describe('Reordering the pages', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, THREE)
	})

	test('A page moves to the front', async ({ page }) => {
		await renamePage(page, 'page-0', 'A')
		await renamePage(page, 'p2', 'B')
		await renamePage(page, 'p3', 'C')
		await reorderPage(page, 'p3', 0)
		expect(await pageNames(page)).toEqual(['C', 'A', 'B'])
	})

	test('A position beyond the end puts the page last', async ({ page }) => {
		await reorderPage(page, 'page-0', 9)
		expect(await pageIds(page)).toEqual(['p2', 'p3', 'page-0'])
	})

	test('The current page follows its page', async ({ page }) => {
		await switchPage(page, 'p2')
		await reorderPage(page, 'p2', 0)
		expect(await pageIds(page)).toEqual(['p2', 'page-0', 'p3'])
		expect(await currentPage(page)).toBe('p2')
		expect(ids(await readShapes(page))).toEqual(['C'])
	})

	test('Moving to the same place changes nothing', async ({ page }) => {
		await reorderPage(page, 'page-0', 0)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		expect(await pageIds(page)).toEqual(['page-0', 'p2', 'p3'])
	})

	test('A default name does not follow the position', async ({ page }) => {
		await reorderPage(page, 'p3', 0)
		expect(await pageNames(page)).toEqual(['Page 3', 'Page 1', 'Page 2'])
	})
})

test.describe('Switching the current page', () => {
	test('Switching shows the other page', async ({ page }) => {
		await seed(page, TWO)
		await switchPage(page, 'p2')
		await switchPage(page, 'page-0')
		await expect(page.getByTestId('shape-A')).toBeVisible()
		await expect(page.getByTestId('shape-C')).toHaveCount(0)
	})

	test('Switching to the current page does nothing', async ({ page }) => {
		await seed(page, TWO)
		await click(page, IN_A)
		const before = await readDocument(page)
		await switchPage(page, 'page-0')
		expect(await readDocument(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await currentPage(page)).toBe('page-0')
	})

	test('Switching is ignored during a gesture', async ({ page }) => {
		await seed(page, TWO)
		await press(page, IN_A)
		await switchPage(page, 'p2')
		expect(await currentPage(page)).toBe('page-0')
		const to = await toScreen(page, { x: IN_A.x + 50, y: IN_A.y })
		await page.mouse.move(to.x, to.y, { steps: 8 })
		await release(page)
		expect((await readShapes(page))[0]?.x).toBe(150)
	})

	test('Switching leaves the tool armed', async ({ page }) => {
		await seed(page, TWO)
		await page.getByTestId('palette-crewBar').click()
		await switchPage(page, 'p2')
		await expect(page.getByTestId('palette-crewBar')).toHaveAttribute('aria-pressed', 'true')
		await click(page, { x: 400, y: 200 })
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['crewBar', 'crewBar'])
		expect(ids(await pageShapes(page, 'page-0'))).toEqual(['A'])
	})
})

test.describe('Each page remembers its camera and its selection', () => {
	test('The camera is remembered per page', async ({ page }) => {
		await seed(page, TWO)
		await wheel(page, { x: 300, y: 300 }, { y: -200 }, { ctrl: true })
		await wheel(page, { x: 300, y: 300 }, { x: 80, y: 40 })
		const first = await readCamera(page)
		await switchPage(page, 'p2')
		await wheel(page, { x: 300, y: 300 }, { y: 150 }, { ctrl: true })
		const second = await readCamera(page)
		expect(second).not.toEqual(first)
		await switchPage(page, 'page-0')
		expect(await readCamera(page)).toEqual(first)
		await switchPage(page, 'p2')
		expect(await readCamera(page)).toEqual(second)
	})

	test('The selection is remembered per page', async ({ page }) => {
		await seed(page, TWO)
		await click(page, IN_A)
		await switchPage(page, 'p2')
		await click(page, { x: 750, y: 622 })
		expect(await selectedIds(page)).toEqual(['C'])
		await switchPage(page, 'page-0')
		expect(await selectedIds(page)).toEqual(['A'])
		await switchPage(page, 'p2')
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('A new page starts clean', async ({ page }) => {
		await seed(page, TWO)
		await click(page, IN_A)
		await wheel(page, { x: 300, y: 300 }, { x: 200, y: 100 })
		await createPage(page)
		expect(await selectedIds(page)).toEqual([])
		expect(await readCamera(page)).toEqual({ x: 0, y: 0, zoom: 1 })
	})

	test('The remembered selection drops deleted shapes', async ({ page }) => {
		await seed(page, TWO)
		await createShape(page, 'baseStronglyAligned', { x: 900, y: 300 })
		expect(await selectedIds(page)).toHaveLength(1)
		await switchPage(page, 'p2')
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect(ids(await readShapes(page))).toEqual(['A'])
		expect(await selectedIds(page)).toEqual([])
	})

	test('Opening a file starts on the first page', async ({ page }) => {
		await seed(page, THREE)
		await switchPage(page, 'p3')
		await click(page, { x: 750, y: 422 })
		await wheel(page, { x: 300, y: 300 }, { y: -100 }, { ctrl: true })
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		expect(await currentPage(opened)).toBe('page-0')
		expect(await selectedIds(opened)).toEqual([])
		expect(await readCamera(opened)).toEqual({ x: 0, y: 0, zoom: 1 })
	})
})

test.describe('Ids are unique across the pages', () => {
	test('A shape of another page has a fresh id', async ({ page }) => {
		await seed(page, paged([], []))
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		await createPage(page)
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		const first = (await pageShapes(page, 'page-0'))[0]?.id
		const second = (await readShapes(page))[0]?.id
		expect(first).toBeDefined()
		expect(second).not.toBe(first)
	})

	test('A deleted page frees no id', async ({ page }) => {
		await seed(page, paged([], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		const deleted = (await readShapes(page))[0]?.id
		await deletePage(page, 'p2')
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		const created = (await readShapes(page))[0]?.id
		expect(created).not.toBe(deleted)
	})

	test('Redo gives back the page and its id', async ({ page }) => {
		await seed(page, paged([], []))
		await createPage(page)
		const created = await pageList(page)
		await undo(page)
		expect(await pageIds(page)).toEqual(['page-0'])
		await redo(page)
		expect(await pageList(page)).toEqual(created)
	})

	test('Ids are repeatable', async ({ page, browser }) => {
		const run = async (p: Page) => {
			await seed(p, paged([], []))
			await createShape(p, 'baseStronglyAligned', { x: 300, y: 300 })
			await createPage(p)
			await createShape(p, 'crewBar', { x: 300, y: 300 })
			await duplicatePage(p, await currentPage(p))
			const doc = await readDocument(p)
			return { pages: await pageIds(p), shapes: ids(doc.shapes), all: doc.pages }
		}
		const first = await run(page)
		const other = await browser.newPage()
		await openEditor(other)
		const second = await run(other)
		await other.close()
		expect(second).toEqual(first)
	})
})

test.describe('A gesture acts on the current page only', () => {
	test('A Base of another page does not stop a drag', async ({ page }) => {
		await seed(
			page,
			paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [base('B', 400, 100)] }], {
				settings: { nonOverlap: true },
			}),
		)
		expect(await currentPage(page)).toBe('page-0')
		expect(ids(await pageShapes(page, 'p2'))).toEqual(['B'])
		await drag(page, IN_A, { x: IN_A.x + 300, y: IN_A.y })
		expect((await readShapes(page))[0]?.x).toBe(400)
	})

	test('A Base of another page holds no member', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await createShape(page, 'crewBar', { x: 200, y: 200 })
		expect((await readShapes(page))[0]?.parent ?? null).toBeNull()
		expect((await pageShapes(page, 'page-0')).every((s) => !s.parent)).toBe(true)
	})

	test('A click hits the current page only', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await click(page, IN_A)
		expect(await selectedIds(page)).toEqual([])
	})

	test('Select all takes the current page', async ({ page }) => {
		await seed(
			page,
			paged(
				[bar('a1', undefined, 0, 0, 300, 44), bar('a2', undefined, 0, 100, 300, 44)],
				[
					{
						id: 'p2',
						name: 'Page 2',
						shapes: [
							bar('b1', undefined, 0, 0, 300, 44),
							bar('b2', undefined, 0, 100, 300, 44),
							bar('b3', undefined, 0, 200, 300, 44),
						],
					},
				],
			),
		)
		await switchPage(page, 'p2')
		await selectAllShortcut(page)
		expect(await selectedIds(page)).toEqual(['b1', 'b2', 'b3'])
	})

	test('Deleting acts on the current page', async ({ page }) => {
		await seed(page, TWO)
		await switchPage(page, 'p2')
		await selectAllShortcut(page)
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toEqual([])
		expect(ids(await pageShapes(page, 'page-0'))).toEqual(['A'])
	})

	test('A guide ignores another page', async ({ page }) => {
		await seed(
			page,
			paged(
				[bar('a', undefined, 300, 0, 300, 44)],
				[{ id: 'p2', name: 'Page 2', shapes: [bar('b', undefined, 0, 400, 300, 44)] }],
			),
		)
		await switchPage(page, 'p2')
		await press(page, { x: 150, y: 422 })
		const to = await toScreen(page, { x: 453, y: 422 })
		await page.mouse.move(to.x, to.y, { steps: 10 })
		const guides = await readGuides(page)
		expect(guides.lines).toEqual([])
		await release(page)
		expect((await readShapes(page))[0]?.x).toBe(303)
	})
})

test.describe('The board draws the current page and the export takes it', () => {
	test('Only the current page is drawn', async ({ page }) => {
		await seed(
			page,
			paged(
				[bar('a1', undefined, 0, 0, 300, 44), bar('a2', undefined, 0, 100, 300, 44)],
				[{ id: 'p2', name: 'Page 2', shapes: [bar('b1', undefined, 0, 0, 300, 44)] }],
			),
		)
		await switchPage(page, 'p2')
		expect(await drawnOrder(page)).toEqual(['b1'])
		await expect(page.getByTestId('shape-b1')).toBeVisible()
	})

	test('A switch redraws the page', async ({ page }) => {
		await seed(
			page,
			paged(
				[
					bar('a1', undefined, 0, 0, 300, 44),
					bar('a2', undefined, 0, 100, 300, 44),
					bar('a3', undefined, 0, 200, 300, 44),
				],
				[{ id: 'p2', name: 'Page 2', shapes: [bar('b1', undefined, 500, 300, 300, 44)] }],
			),
		)
		await switchPage(page, 'p2')
		expect(await drawnOrder(page)).toEqual(['b1'])
		const box = await page
			.getByTestId('shape-b1')
			.locator('[data-part="body"], [data-part="line"]')
			.first()
			.boundingBox()
		const at = await toScreen(page, { x: 500, y: 300 })
		expect(Math.abs((box?.x ?? 0) - at.x)).toBeLessThanOrEqual(2)
		expect(Math.abs((box?.y ?? 0) - at.y)).toBeLessThanOrEqual(2)
	})

	test('An export of all pages keeps what each page remembers', async ({ page }) => {
		await seed(page, TWO)
		await click(page, IN_A)
		await wheel(page, { x: 300, y: 300 }, { y: -200 }, { ctrl: true })
		const firstCamera = await readCamera(page)
		await switchPage(page, 'p2')
		await click(page, { x: 750, y: 622 })
		expect(await selectedIds(page)).toEqual(['C'])
		const secondCamera = await readCamera(page)
		await openExport(page)
		await allPagesCheckbox(page).check()
		const files = await confirmExportAll(page, 2)
		expect(files).toHaveLength(2)
		expect(await currentPage(page)).toBe('p2')
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await readCamera(page)).toEqual(secondCamera)
		await switchPage(page, 'page-0')
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readCamera(page)).toEqual(firstCamera)
	})

	test('An export takes the current page', async ({ page }) => {
		await seed(
			page,
			paged(
				[{ id: 'G', kind: 'crewGovernance', x: 0, y: 0, w: 400, h: 44 }],
				[
					{
						id: 'p2',
						name: 'Page 2',
						shapes: [{ id: 'F', kind: 'forumMarket', x: 0, y: 0, w: 300, h: 300 }],
					},
				],
			),
		)
		await switchPage(page, 'p2')
		const file = await exportAs(page, { format: 'svg' })
		const text = svgText(file)
		expect(text).toContain('data-shape-id="F"')
		expect(text).not.toContain('data-shape-id="G"')
	})
})

test.describe('A connector belongs to the page of its elements', () => {
	type Ends = {
		from: { x: number; y: number; shape?: string }
		to: { x: number; y: number; shape?: string }
	}
	const ends = (s: Shape) => (s as unknown as { connector: Ends }).connector
	const shapes = [
		rect('A', 100, 100),
		rect('B', 400, 300),
		connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
		connector('f', { x: 300, y: 600 }, { x: 500, y: 700 }),
	]

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, paged(shapes, []))
	})

	test('Duplicating a page keeps the connectors attached to the copies', async ({ page }) => {
		const first = await pageShapes(page, 'page-0')
		await duplicatePage(page, 'page-0')
		const copy = await readShapes(page)
		expect(copy).toHaveLength(4)
		for (const s of copy) expect(['A', 'B', 'k', 'f']).not.toContain(s.id)
		const [a, b, k, f] = copy
		if (!a || !b || !k || !f) throw new Error('four shapes')
		expect([ends(k).from.shape, ends(k).to.shape]).toEqual([a.id, b.id])
		expect([ends(f).from, ends(f).to]).toEqual([
			{ x: 300, y: 600 },
			{ x: 500, y: 700 },
		])
		const original = await pageShapes(page, 'page-0')
		expect(original).toEqual(first)
		const kept = original.find((s) => s.id === 'k')
		if (!kept) throw new Error('k')
		expect([ends(kept).from.shape, ends(kept).to.shape]).toEqual(['A', 'B'])
	})

	test('Undoing a page duplicate removes its connectors', async ({ page }) => {
		const first = await pageShapes(page, 'page-0')
		await duplicatePage(page, 'page-0')
		expect(await pageIds(page)).toHaveLength(2)
		await undo(page)
		expect(await pageIds(page)).toEqual(['page-0'])
		expect(await readShapes(page)).toEqual(first)
	})
})

test.describe('A frame belongs to its page', () => {
	test('A frame is drawn on its page only', async ({ page }) => {
		await seed(
			page,
			pagesNamed(
				['A', 'B'],
				[
					[frame({ id: 'F', x: 0, y: 0, name: 'Intro' })],
					[frame({ id: 'G', x: 0, y: 0, name: 'Detail' })],
				],
			),
		)
		await switchPage(page, 'p2')
		expect((await readFrames(page)).map((f) => f.name)).toEqual(['Detail'])
		await switchPage(page, 'p1')
		expect((await readFrames(page)).map((f) => f.name)).toEqual(['Intro'])
	})

	test('Duplicating a page copies its frames', async ({ page }) => {
		await seed(
			page,
			pagesNamed(
				['A'],
				[
					[
						frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
						frame({ id: 'G', x: 2000, y: 0, name: 'Detail' }),
						bar('C', undefined, 100, 100, 300, 44),
					],
				],
			),
		)
		await duplicatePage(page, 'p1')
		const doc = await readDocument(page)
		const copies = doc.shapes ?? []
		expect(copies.map((s) => s.kind)).toEqual(['frame', 'frame', 'crewBar'])
		expect(copies.map((s) => s.name ?? null)).toEqual(['Intro', 'Detail', null])
		for (const c of copies) expect(['F', 'G', 'C']).not.toContain(c.id)
		expect((await readFrames(page)).map((f) => f.name)).toEqual(['Intro', 'Detail'])
		const first = (doc.pages ?? []).find((p) => p.id === 'p1')?.shapes ?? []
		expect(first.map((s) => s.id)).toEqual(['F', 'G', 'C'])
	})
})

/** A frame of 320 by 180 at (x, y), named `name`. */
const slide = (id: string, x: number, name: string) =>
	frame({ id, x, y: 100, w: 320, h: 180, name })

/** The names of the slides with the name of the page that holds each frame. */
async function slidesWithPages(page: Page): Promise<[string, string][]> {
	const doc = await readDocument(page)
	const pages = doc.pages ?? []
	return (doc.presentation ?? []).map((id) => {
		const current = pages[doc.currentPage ?? 0]
		const inCurrent = doc.shapes.find((s) => s.id === id)
		if (inCurrent) return [inCurrent.name ?? '', current?.name ?? '']
		const holder = pages.find((p) => (p.shapes ?? []).some((s) => s.id === id))
		const shape = holder?.shapes?.find((s) => s.id === id)
		return [shape?.name ?? '', holder?.name ?? '']
	})
}

/** "A" and "B" on the page "Today", "C" on the page "Target", in the sequence `order`. */
function todayAndTarget(order?: string[]) {
	return {
		nextId: 100,
		shapes: [slide('A', 100, 'A'), slide('B', 500, 'B')],
		pages: [
			{ id: 'page-0', name: 'Today', shapes: [] },
			{ id: 'p2', name: 'Target', shapes: [slide('C', 100, 'C')] },
		],
		...(order ? { presentation: order } : {}),
	}
}

test.describe('The slides follow the operations on the pages', () => {
	test('Duplicating a page puts its slides after the slides of the page', async ({ page }) => {
		await seed(page, todayAndTarget())
		await pageAction(page, 'Today', 'duplicate')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Today copy', 'Target'])
		expect(await slidesWithPages(page)).toEqual([
			['A', 'Today'],
			['B', 'Today'],
			['A', 'Today copy'],
			['B', 'Today copy'],
			['C', 'Target'],
		])
	})

	test('The copies follow the order of the slides, not the paint order', async ({ page }) => {
		await seed(page, todayAndTarget(['B', 'C', 'A']))
		await pageAction(page, 'Today', 'duplicate')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Today copy', 'Target'])
		expect(await slidesWithPages(page)).toEqual([
			['B', 'Today'],
			['C', 'Target'],
			['A', 'Today'],
			['B', 'Today copy'],
			['A', 'Today copy'],
		])
	})

	test('Deleting a page removes its slides', async ({ page }) => {
		await seed(page, todayAndTarget(['A', 'C', 'B']))
		await pageAction(page, 'Target', 'delete')
		await page.getByTestId('delete-page-confirm').click()
		await expect.poll(() => pageNames(page)).toEqual(['Today'])
		expect(await readSequence(page)).toEqual(['A', 'B'])
	})

	test('Reordering the pages leaves the order of the slides', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			shapes: [slide('A', 100, 'A')],
			pages: [
				{ id: 'page-0', name: 'Today', shapes: [] },
				{ id: 'p2', name: 'Target', shapes: [slide('C', 100, 'C')] },
			],
		})
		await pageAction(page, 'Target', 'moveUp')
		await expect.poll(() => pageNames(page)).toEqual(['Target', 'Today'])
		expect(await readSequence(page)).toEqual(['A', 'C'])
	})
})

test.describe('Each page has a background color', () => {
	test('A new document has the default background', async ({ page }) => {
		expect(await boardBackground(page)).toBe('#f2f2f2')
		expect(await pageBackgrounds(page)).toEqual({ 'page-0': {} })
	})

	test('Switching page shows its background', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds([], [{ id: 'page-5', name: 'Page 2', shapes: [] }], ['#ffe2df']),
		)
		await expect.poll(() => boardBackground(page)).toBe('#ffe2df')
		await switchPage(page, 'page-5')
		await expect.poll(() => boardBackground(page)).toBe('#f2f2f2')
		await switchPage(page, 'page-0')
		await expect.poll(() => boardBackground(page)).toBe('#ffe2df')
	})

	test('A created page takes the background of the current page', async ({ page }) => {
		await chooseBackground(page, 'Page 1', 'Light blue')
		await pageCreateRow(page).click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		const [first, second] = await pageIds(page)
		expect(await currentPage(page)).toBe(second)
		await expect.poll(() => boardBackground(page)).toBe('#d6edfe')
		expect((await pageBackgrounds(page))[first ?? '']).toEqual({ background: '#d6edfe' })
	})

	test('A duplicated page keeps its own background', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await chooseBackground(page, 'Today', 'Light red')
		await chooseBackground(page, 'Target', 'Light violet')
		await pageAction(page, 'Target', 'duplicate')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Target', 'Target copy'])
		const [, , copy] = await pageIds(page)
		await expect.poll(() => currentPage(page)).toBe(copy)
		await expect.poll(() => boardBackground(page)).toBe('#ece5fe')
		expect((await pageBackgrounds(page)).p1).toEqual({ background: '#ffe2df' })
	})

	test('A background changes no text color', async ({ page }) => {
		const note = postIt('P', 100, 100, 200, 200, 'Plan')
		await seed(page, paged([note], []))
		const before = await textColorOf(page, 'P')
		expect(before).not.toBeNull()
		await seed(page, pagedWithBackgrounds([note], [], ['#000000']))
		await expect.poll(() => boardBackground(page)).toBe('#000000')
		expect(await textColorOf(page, 'P')).toBe(before)
	})
})

test.describe('An edited path travels with its connector', () => {
	test('A duplicated page keeps the edited curve', async ({ page }) => {
		await seed(page, paged([rect('A', 100, 100), rect('B', 380, 260), curveAB('k', SPEC_PATH)], []))
		type Line = {
			connector: { points: [number, number][]; from: { shape?: string }; to: { shape?: string } }
		}
		const original = (await pageShapes(page, 'page-0')).find((s) => s.id === 'k') as unknown as Line
		expect(original.connector.points).toHaveLength(7)
		await duplicatePage(page, 'page-0')
		const copy = await readShapes(page)
		expect(copy).toHaveLength(3)
		for (const s of copy) expect(['A', 'B', 'k']).not.toContain(s.id)
		const [a, b, k] = copy
		if (!a || !b || !k) throw new Error('three shapes')
		const c = (k as unknown as Line).connector
		expect([c.from.shape, c.to.shape]).toEqual([a.id, b.id])
		expect(c.points).toEqual(original.connector.points)
	})
})

test.describe('An edited right-angle route travels with its connector', () => {
	test('A duplicated page keeps the edited right-angle route', async ({ page }) => {
		const inserted: [number, number][] = [
			[330, 150],
			[330, 220],
			[330, 350],
		]
		await seed(page, paged([rect('A', 100, 100), rect('B', 400, 300), elbowAB('k', inserted)], []))
		type Line = {
			connector: {
				points: [number, number][]
				waypoints?: [number, number][]
				from: { shape?: string }
				to: { shape?: string }
			}
		}
		const original = (await pageShapes(page, 'page-0')).find((s) => s.id === 'k') as unknown as Line
		expect(original.connector.points).toEqual([[260, 150], ...inserted, [400, 350]])
		await duplicatePage(page, 'page-0')
		const copy = await readShapes(page)
		expect(copy).toHaveLength(3)
		for (const s of copy) expect(['A', 'B', 'k']).not.toContain(s.id)
		const [a, b, k] = copy
		if (!a || !b || !k) throw new Error('three shapes')
		const c = (k as unknown as Line).connector
		expect([c.from.shape, c.to.shape]).toEqual([a.id, b.id])
		expect(c.points).toEqual(original.connector.points)
		expect(c.waypoints).toEqual(inserted)
	})
})
