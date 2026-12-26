import type { Browser, Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	applyProperties,
	backgroundDialog,
	bar,
	base,
	boardBackground,
	click,
	colorClear,
	currentPage,
	drag,
	editingId,
	escapePageListAfterDialog,
	installHostCommands,
	modifier,
	openBackgroundDialog,
	openEditor,
	openPageList,
	openProperties,
	pageAction,
	pageActionItem,
	pageActions,
	pageActionsMenu,
	pageBackgrounds,
	pageControl,
	pageCreateRow,
	paged,
	pagedWithBackgrounds,
	pageIds,
	pageLine,
	pageListMenu,
	pageListNames,
	pageNameField,
	pageNames,
	pageRow,
	pageShapes,
	pagesNamed,
	postIt,
	readCamera,
	readDocument,
	readDocumentColors,
	readHistory,
	readShape,
	readShapes,
	redo,
	seed,
	selectedIds,
	sendHostPayload,
	sendStepPageCommand,
	setDocumentColors,
	switchPage,
	toScreen,
	undo,
	wheel,
} from './helpers'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { onDocuments } from './helpers/documents'
import { buildTtufxV2 } from './helpers/files'
import { boardFromFile, openOwnBoard } from './helpers/templates'

/**
 * Spec `pages`, the controls of the pages (change `pages-ui`): the page control at the top left of
 * the board, its list, the menus of actions, the rename field, the confirmation of a deletion, and
 * the Page Up and Page Down keys. Documents of several pages are seeded; every operation of a
 * scenario is a real mouse or keyboard gesture.
 */

interface Box {
	x: number
	y: number
	width: number
	height: number
}

async function boxOf(locator: Locator): Promise<Box> {
	const box = await locator.boundingBox()
	if (!box) throw new Error('no box')
	return box
}

const overlaps = (a: Box, b: Box) =>
	a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The page control shows the current page', () => {
	test('The control shows the name of the current page', async ({ page }) => {
		const control = pageControl(page)
		await expect(control).toBeVisible()
		await expect(control).toHaveText('Page 1')
		await expect(control.locator('svg')).toHaveCount(1)
		await expect(control).toHaveAccessibleName('Page: Page 1')
		await expect(control).toHaveAttribute('aria-haspopup', 'menu')
		await expect(control).toHaveAttribute('aria-expanded', 'false')
	})

	test('The control sits at the top left of the board', async ({ page }) => {
		const control = pageControl(page)
		await expect(control).toBeVisible()
		const before = await boxOf(control)
		const bar = await boxOf(page.getByTestId('toolbar'))
		const palette = await boxOf(page.getByTestId('palette'))
		const area = await boxOf(page.getByTestId('board-area'))
		// Under the top bar, to the right of the palette, inside the board area.
		expect(before.y).toBeGreaterThanOrEqual(bar.y + bar.height)
		expect(before.x).toBeGreaterThanOrEqual(palette.x + palette.width)
		expect(before.x).toBeGreaterThanOrEqual(area.x)
		for (const group of ['file-group', 'display-group', 'palette']) {
			expect(overlaps(before, await boxOf(page.getByTestId(group))), group).toBe(false)
		}
		// At the top left: nearer the left and the top edges of the area than its middle.
		expect(before.x - area.x).toBeLessThan(40)
		expect(before.y - (bar.y + bar.height)).toBeLessThan(40)
		// A pan and a zoom move the board, not the control.
		const camera = await readCamera(page)
		await wheel(page, { x: 400, y: 400 }, { x: 120, y: 80 })
		await wheel(page, { x: 400, y: 400 }, { y: -200 }, { ctrl: true })
		expect(await readCamera(page)).not.toEqual(camera)
		expect(await boxOf(control)).toEqual(before)
	})

	test('The tooltip of the control shows the full name', async ({ page }) => {
		await seed(page, pagesNamed(['Target', 'Other']))
		await expect(pageControl(page)).toHaveText('Target')
		await pageControl(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Target')
	})

	test('The control follows the keyboard path', async ({ page }) => {
		await page.getByTestId('behavior-button').focus()
		let reached = ''
		for (let i = 0; i < 12; i++) {
			await page.keyboard.press('Tab')
			const outside = await page.evaluate(
				() => document.activeElement?.closest('[data-testid="display-group"]') === null,
			)
			if (outside) {
				reached = await page.evaluate(
					() => document.activeElement?.getAttribute('data-testid') ?? 'nothing',
				)
				break
			}
		}
		expect(reached).toBe('page-control')
	})
})

/** A point of the empty board, far from the control, its list and the shapes of the tests. */
const EMPTY = { x: 1100, y: 640 }

test.describe('The page list shows every page and a create row', () => {
	test('The list shows all the pages and the create row', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await pageControl(page).click()
		const list = page.getByRole('menu', { name: 'Pages' })
		await expect(list).toBeVisible()
		await expect(pageControl(page)).toHaveAttribute('aria-expanded', 'true')
		expect(await pageListNames(page)).toEqual(['Today', 'Target', 'Detail'])
		for (const name of ['Today', 'Target', 'Detail']) {
			await expect(pageLine(page, name).getByTestId('page-actions')).toBeVisible()
		}
		// The create row is the last row of the list.
		const rows = await list
			.locator('[role="menuitemradio"], [data-testid="page-create"]')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim() ?? ''))
		expect(rows).toEqual(['Today', 'Target', 'Detail', 'Create a new page'])
		await expect(pageCreateRow(page)).toHaveAccessibleName('Create a new page')
		await expect(pageCreateRow(page).locator('svg')).toHaveCount(1)
	})

	test('The row of the current page is checked and highlighted', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await switchPage(page, 'p2')
		await openPageList(page)
		await expect(pageRow(page, 'Target')).toHaveAttribute('aria-checked', 'true')
		await expect(pageRow(page, 'Today')).toHaveAttribute('aria-checked', 'false')
		await expect(pageRow(page, 'Detail')).toHaveAttribute('aria-checked', 'false')
		const background = (name: string) =>
			pageLine(page, name).evaluate((el) => getComputedStyle(el).backgroundColor)
		const current = await background('Target')
		expect(current).not.toBe(await background('Today'))
		expect(current).not.toBe(await background('Detail'))
	})

	test('Escape closes the list', async ({ page }) => {
		await openPageList(page)
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		await expect(pageControl(page)).toHaveAttribute('aria-expanded', 'false')
		await expect(pageControl(page)).toBeFocused()
	})

	test('A press outside closes the list', async ({ page }) => {
		await openPageList(page)
		await page.mouse.click(EMPTY.x, EMPTY.y)
		await expect(pageListMenu(page)).toBeHidden()
		await expect(pageControl(page)).toHaveAttribute('aria-expanded', 'false')
	})

	test('A second press on the control closes the list', async ({ page }) => {
		await openPageList(page)
		await pageControl(page).click()
		await expect(pageListMenu(page)).toBeHidden()
		await expect(pageControl(page)).toHaveAttribute('aria-expanded', 'false')
	})

	test('Opening the list changes nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 300, 300)], nextId: 1 })
		await click(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual(['A'])
		const document = await readDocument(page)
		const camera = await readCamera(page)
		const history = await readHistory(page)
		await openPageList(page)
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readDocument(page)).toEqual(document)
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual(history)
	})

	test('A long list scrolls inside the window', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 480 })
		await seed(page, pagesNamed(Array.from({ length: 20 }, (_, i) => `Page ${i + 1}`)))
		await openPageList(page)
		const list = pageListMenu(page)
		const box = await boxOf(list)
		expect(box.y).toBeGreaterThanOrEqual(0)
		expect(box.y + box.height).toBeLessThanOrEqual(480)
		await expect(pageCreateRow(page)).not.toBeInViewport()
		await list.hover()
		await page.mouse.wheel(0, 2000)
		await expect(pageCreateRow(page)).toBeInViewport()
		const row = await boxOf(pageCreateRow(page))
		expect(row.y + row.height).toBeLessThanOrEqual(box.y + box.height + 1)
	})
})

/** The Base `A` on the first page ("Page 1"), the Crew bar `C` on the second ("Page 2", `p2`). */
const TWO_PAGES = paged(
	[base('A', 300, 300)],
	[{ id: 'p2', name: 'Page 2', shapes: [bar('C', undefined, 300, 300, 300, 44)] }],
)

/** The title of the web build, where the modified state shows (spec `undo-redo`). */
const CLEAR = 'TimeToUnfix'

test.describe('Choosing a page in the list switches to it', () => {
	test('A click on a row switches the page', async ({ page }) => {
		await seed(page, TWO_PAGES)
		await expect(page.getByTestId('shape-A')).toBeVisible()
		const history = await readHistory(page)
		await openPageList(page)
		await pageRow(page, 'Page 2').click()
		await expect(page.getByTestId('shape-C')).toBeVisible()
		await expect(page.getByTestId('shape-A')).toHaveCount(0)
		await expect(pageControl(page)).toHaveText('Page 2')
		await expect(pageRow(page, 'Page 2')).toHaveAttribute('aria-checked', 'true')
		await expect(pageListMenu(page)).toBeVisible()
		expect(await readHistory(page)).toEqual(history)
		expect(await page.title()).toBe(CLEAR)
	})

	test('A page chosen in the list keeps its view', async ({ page }) => {
		await seed(page, TWO_PAGES)
		await click(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual(['A'])
		await wheel(page, { x: 400, y: 400 }, { y: -200 }, { ctrl: true })
		const camera = await readCamera(page)
		await openPageList(page)
		await pageRow(page, 'Page 2').click()
		await expect(page.getByTestId('shape-C')).toBeVisible()
		await pageRow(page, 'Page 1').click()
		await expect(page.getByTestId('shape-A')).toBeVisible()
		expect(await currentPage(page)).toBe('page-0')
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readCamera(page)).toEqual(camera)
	})

	test('Choosing the current page changes nothing', async ({ page }) => {
		await seed(page, TWO_PAGES)
		await click(page, { x: 400, y: 400 })
		const camera = await readCamera(page)
		const history = await readHistory(page)
		await openPageList(page)
		await pageRow(page, 'Page 1').click()
		expect(await currentPage(page)).toBe('page-0')
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual(history)
		await expect(pageListMenu(page)).toBeVisible()
	})

	test('An open text ends before the switch', async ({ page }) => {
		await seed(page, paged([postIt('P', 300, 300)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		const at = await toScreen(page, { x: 400, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Plan')
		await pageControl(page).click()
		await pageRow(page, 'Page 2').click()
		await expect.poll(() => currentPage(page)).toBe('p2')
		expect(await editingId(page)).toBeNull()
		expect((await pageShapes(page, 'page-0'))[0]?.text).toContain('Plan')
	})
})

test.describe('The page control shows the current page', () => {
	test('The control follows the current page', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await openPageList(page)
		await pageRow(page, 'Target').click()
		await expect(pageControl(page)).toHaveText('Target')
		await expect(pageControl(page)).toHaveAccessibleName('Page: Target')
	})
})

test.describe('Creating a page from the list', () => {
	test('Creating a page adds it and switches to it', async ({ page }) => {
		await seed(page, { shapes: [base('A', 300, 300)], nextId: 1 })
		await openPageList(page)
		await pageCreateRow(page).click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		const [, second] = await pageIds(page)
		expect(await currentPage(page)).toBe(second)
		await expect(page.getByTestId('shape-A')).toHaveCount(0)
		await expect(pageControl(page)).toHaveText('Page 2')
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Page 2')).toHaveAttribute('aria-checked', 'true')
	})
})

test.describe('Creating a page from the list', () => {
	test('Creating a page from the list is one undo step', async ({ page }) => {
		await openPageList(page)
		await pageCreateRow(page).click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		const ids = await pageIds(page)
		await undo(page)
		expect(await pageNames(page)).toEqual(['Page 1'])
		expect(await currentPage(page)).toBe(ids[0])
		await redo(page)
		expect(await pageIds(page)).toEqual(ids)
		expect(await pageNames(page)).toEqual(['Page 1', 'Page 2'])
		expect(await currentPage(page)).toBe(ids[1])
	})
})

test.describe('The page control shows the current page', () => {
	test('The control follows an undo', async ({ page }) => {
		await openPageList(page)
		await pageCreateRow(page).click()
		await expect(pageControl(page)).toHaveText('Page 2')
		await undo(page)
		await expect(pageControl(page)).toHaveText('Page 1')
		await expect(pageRow(page, 'Page 1')).toHaveAttribute('aria-checked', 'true')
		expect(await pageListNames(page)).toEqual(['Page 1'])
	})
})

test.describe('Each page row has a menu of seven actions', () => {
	test('The menu of actions lists seven actions', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await openPageList(page)
		await pageActions(page, 'Target').click()
		const menu = pageActionsMenu(page)
		await expect(menu).toBeVisible()
		await expect(menu).toHaveAttribute('role', 'menu')
		await expect(pageActions(page, 'Target')).toHaveAttribute('aria-expanded', 'true')
		const items = await menu
			.getByRole('menuitem')
			.evaluateAll((nodes) =>
				nodes.map((n) => [n.textContent?.trim() ?? '', n.getAttribute('aria-disabled') ?? 'false']),
			)
		expect(items).toEqual([
			['Rename', 'false'],
			['Duplicate', 'false'],
			['Background color…', 'false'],
			['Tools…', 'false'],
			['Delete', 'false'],
			['Move up', 'false'],
			['Move down', 'false'],
		])
		// Next to the row: it starts at the height of the row, to its right or over its end.
		const line = await boxOf(pageLine(page, 'Target'))
		const box = await boxOf(menu)
		expect(Math.abs(box.y - line.y)).toBeLessThan(line.height)
		expect(box.x).toBeGreaterThan(line.x + line.width / 2)
		expect(await currentPage(page)).toBe('p1')
		await expect(pageListMenu(page)).toBeVisible()
	})

	test('A local document offers no Export as template', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await openPageList(page)
		await pageActions(page, 'Today').click()
		await expect(pageActionsMenu(page)).toBeVisible()
		await expect(pageActionsMenu(page).getByRole('menuitem')).toHaveText([
			'Rename',
			'Duplicate',
			'Background color…',
			'Tools…',
			'Delete',
			'Move up',
			'Move down',
		])
		await expect(
			pageActionsMenu(page).getByRole('menuitem', { name: 'Export as template' }),
		).toHaveCount(0)
	})

	test('Escape closes the menu of actions only', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await openPageList(page)
		await pageActions(page, 'Target').click()
		await expect(pageActionItem(page, 'rename')).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(pageActionsMenu(page)).toBeHidden()
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageActions(page, 'Target')).toBeFocused()
		await expect(pageActions(page, 'Target')).toHaveAttribute('aria-expanded', 'false')
	})
})

test.describe('Each page row has a menu of seven actions', () => {
	// A signed-in owner's online board (change `personal-page-templates`): a server of its own.
	const OWNERS = ['pages-tpl-1@example.test', 'pages-tpl-2@example.test']
	let fake: Fake
	let server: SignedInServer

	test.beforeAll(async () => {
		fake = await startFake()
		server = await startSignedIn(fake, OWNERS)
	})

	test.afterAll(async () => {
		await server?.stop()
		await fake?.stop()
	})

	/** Owner `i` on its online board of the pages `names`, in `language` when given. */
	async function onlineBoard(
		browser: Browser,
		i: number,
		names: string[],
		language?: string,
	): Promise<Page> {
		const owner = { email: OWNERS[i] ?? '', name: `Owner ${i}` }
		const page = await onDocuments(browser, server, owner)
		const file = buildTtufxV2(
			names.map((name, at) => ({ id: `p${at + 1}`, name, shapes: [] })),
			language ? { language } : {},
		)
		await openOwnBoard(page, server, await boardFromFile(page, file))
		return page
	}

	test("The menu of a signed-in owner's online page holds Export as template", async ({
		browser,
	}) => {
		const page = await onlineBoard(browser, 0, ['Today', 'Target', 'Detail'])
		const before = await currentPage(page)
		await openPageList(page)
		await pageActions(page, 'Target').click()
		const items = await pageActionsMenu(page)
			.getByRole('menuitem')
			.evaluateAll((nodes) =>
				nodes.map((n) => [n.textContent?.trim() ?? '', n.getAttribute('aria-disabled') ?? 'false']),
			)
		expect(items).toEqual([
			['Rename', 'false'],
			['Duplicate', 'false'],
			['Background color…', 'false'],
			['Tools…', 'false'],
			['Export as template', 'false'],
			['Delete', 'false'],
			['Move up', 'false'],
			['Move down', 'false'],
		])
		expect(await currentPage(page)).toBe(before)
		await page.context().close()
	})

	test('Export as template speaks French', async ({ browser }) => {
		const page = await onlineBoard(browser, 1, ['Crews'], 'fr')
		await openPageList(page)
		await pageActions(page, 'Crews').click()
		const items = await pageActionsMenu(page)
			.getByRole('menuitem')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim() ?? ''))
		expect(items.slice(3, 6)).toEqual(['Outils…', 'Exporter comme modèle', 'Supprimer'])
		await pageActionsMenu(page)
			.getByRole('menuitem', { name: 'Exporter comme modèle', exact: true })
			.click()
		await expect(page.getByText('« Crews » a été exporté dans vos modèles.')).toBeVisible()
		await page.context().close()
	})
})

test.describe('Renaming a page in the list', () => {
	test('Rename by a double click and Enter', async ({ page }) => {
		const history = await readHistory(page)
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		await page.keyboard.type('Today')
		await page.keyboard.press('Enter')
		await expect.poll(() => pageNames(page)).toEqual(['Today'])
		await expect(pageRow(page, 'Today')).toBeVisible()
		await expect(pageControl(page)).toHaveText('Today')
		await expect(pageNameField(page)).toHaveCount(0)
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Today')).toBeFocused()
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
	})

	test('Rename from the menu of actions', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		await pageAction(page, 'Page 2', 'rename')
		const field = page.getByRole('textbox', { name: 'Page name' })
		await expect(field).toHaveValue('Page 2')
		await expect(field).toBeFocused()
		expect(
			await field.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd]),
		).toEqual([0, 'Page 2'.length])
		await page.keyboard.type('Target')
		await page.keyboard.press('Enter')
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Target'])
	})

	test('Escape cancels a rename', async ({ page }) => {
		const history = await readHistory(page)
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		await page.keyboard.type('Other')
		await page.keyboard.press('Escape')
		await expect(pageNameField(page)).toHaveCount(0)
		expect(await pageNames(page)).toEqual(['Page 1'])
		expect(await readHistory(page)).toEqual(history)
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Page 1')).toBeVisible()
	})

	test('A press outside the field validates the rename', async ({ page }) => {
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		await page.keyboard.type('Target')
		await page.mouse.click(EMPTY.x, EMPTY.y)
		await expect.poll(() => pageNames(page)).toEqual(['Target'])
		await expect(pageListMenu(page)).toBeHidden()
	})

	test('An emptied field gives the default name', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Target']))
		await pageAction(page, 'Target', 'rename')
		await expect(pageNameField(page)).toBeFocused()
		await page.keyboard.press('Backspace')
		await expect(pageNameField(page)).toHaveValue('')
		await page.keyboard.press('Enter')
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
	})

	test('The keys of the rename field stay in the field', async ({ page }) => {
		await seed(page, { shapes: [base('A', 300, 300)], nextId: 1 })
		await click(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual(['A'])
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		const mod = await modifier(page)
		await page.keyboard.press('Backspace')
		await page.keyboard.press(`${mod}+a`)
		await page.keyboard.press('ArrowLeft')
		await page.keyboard.type('X')
		await expect(pageNameField(page)).toHaveValue('X')
		const shapes = await readShapes(page)
		expect(shapes.map((s) => [s.id, s.x, s.y])).toEqual([['A', 300, 300]])
		expect(await selectedIds(page)).toEqual(['A'])
	})
})

test.describe('Renaming a page in the list', () => {
	test('A rename from the list is one undo step', async ({ page }) => {
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await page.keyboard.type('Today')
		await page.keyboard.press('Enter')
		await expect(pageControl(page)).toHaveText('Today')
		await undo(page)
		expect(await pageNames(page)).toEqual(['Page 1'])
		await expect(pageControl(page)).toHaveText('Page 1')
		await expect(pageRow(page, 'Page 1')).toBeVisible()
		await redo(page)
		expect(await pageNames(page)).toEqual(['Today'])
		await expect(pageControl(page)).toHaveText('Today')
		await expect(pageRow(page, 'Today')).toBeVisible()
	})
})

test.describe('Duplicating a page from the list', () => {
	const today = () =>
		pagesNamed(['Today'], [[base('A', 300, 300, 400, 300), bar('C', 'A', 340, 340, 300, 44)]])

	test('Duplicate from the menu of actions', async ({ page }) => {
		await seed(page, today())
		const originals = (await readShapes(page)).map((s) => [s.kind, s.x, s.y, s.w, s.h])
		await pageAction(page, 'Today', 'duplicate')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Today copy'])
		const [, copy] = await pageIds(page)
		expect(await currentPage(page)).toBe(copy)
		const shapes = await readShapes(page)
		expect(shapes.map((s) => [s.kind, s.x, s.y, s.w, s.h])).toEqual(originals)
		expect(shapes.map((s) => s.id)).not.toContain('A')
		expect(await selectedIds(page)).toEqual([])
		await expect(pageControl(page)).toHaveText('Today copy')
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Today copy')).toHaveAttribute('aria-checked', 'true')
	})

	test.describe(() => {
		test.use({ locale: 'fr-FR' })

		test('The copy is named in French', async ({ page }) => {
			await seed(page, { ...pagesNamed(["Aujourd'hui"]), language: 'fr' })
			await expect(pageControl(page)).toHaveAccessibleName("Page : Aujourd'hui")
			await pageAction(page, "Aujourd'hui", 'duplicate')
			await expect.poll(() => pageNames(page)).toEqual(["Aujourd'hui", "Aujourd'hui (copie)"])
		})
	})
})

test.describe('Duplicating a page from the list', () => {
	test('A duplicate from the list is one undo step', async ({ page }) => {
		await seed(page, pagesNamed(['Today'], [[base('A', 300, 300)]]))
		await pageAction(page, 'Today', 'duplicate')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Today copy'])
		const ids = await pageIds(page)
		const shapeIds = (await readShapes(page)).map((s) => s.id)
		await undo(page)
		expect(await pageNames(page)).toEqual(['Today'])
		expect(await currentPage(page)).toBe('p1')
		await expect(pageControl(page)).toHaveText('Today')
		await redo(page)
		expect(await pageIds(page)).toEqual(ids)
		expect(await currentPage(page)).toBe(ids[1])
		expect((await readShapes(page)).map((s) => s.id)).toEqual(shapeIds)
		await expect(pageControl(page)).toHaveText('Today copy')
	})
})

test.describe('Deleting a page from the list', () => {
	/** Counts the dialogs of the browser (alert, confirm, prompt), which must never show. */
	function browserDialogs(page: Page): () => number {
		let count = 0
		page.on('dialog', (dialog) => {
			count++
			void dialog.dismiss()
		})
		return () => count
	}
	const confirmation = (page: Page) => page.getByRole('dialog', { name: 'Delete page' })
	const withBase = () => pagesNamed(['Page 1', 'Page 2'], [[], [base('B', 300, 300)]])

	test('An empty page is deleted without a question', async ({ page }) => {
		const dialogs = browserDialogs(page)
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		await pageAction(page, 'Page 2', 'delete')
		await expect.poll(() => pageNames(page)).toEqual(['Page 1'])
		await expect(confirmation(page)).toBeHidden()
		await expect(pageListMenu(page)).toBeVisible()
		expect(await pageListNames(page)).toEqual(['Page 1'])
		expect(dialogs()).toBe(0)
	})

	test('A page with elements asks before it is deleted', async ({ page }) => {
		const dialogs = browserDialogs(page)
		await seed(page, withBase())
		await pageAction(page, 'Page 2', 'delete')
		const dialog = confirmation(page)
		await expect(dialog).toBeVisible()
		await expect(dialog).toContainText('Delete the page “Page 2” and everything on it?')
		await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
		expect(await pageNames(page)).toEqual(['Page 1', 'Page 2'])
		expect(dialogs()).toBe(0)
		await dialog.getByRole('button', { name: 'Delete' }).click()
		await expect(dialog).toBeHidden()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1'])
		expect(dialogs()).toBe(0)
	})

	test('Cancel keeps the page', async ({ page }) => {
		await seed(page, withBase())
		const history = await readHistory(page)
		await pageAction(page, 'Page 2', 'delete')
		await confirmation(page).getByRole('button', { name: 'Cancel' }).click()
		await expect(confirmation(page)).toBeHidden()
		await expect(pageListMenu(page)).toBeVisible()
		await pageAction(page, 'Page 2', 'delete')
		await expect(confirmation(page)).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(confirmation(page)).toBeHidden()
		expect(await pageNames(page)).toEqual(['Page 1', 'Page 2'])
		expect((await pageShapes(page, 'p2')).map((s) => s.id)).toEqual(['B'])
		expect(await readHistory(page)).toEqual(history)
		await expect(pageListMenu(page)).toBeVisible()
	})

	test('Delete is disabled on the last page', async ({ page }) => {
		const dialogs = browserDialogs(page)
		const history = await readHistory(page)
		await openPageList(page)
		await pageActions(page, 'Page 1').click()
		const item = pageActionItem(page, 'delete')
		await expect(item).toHaveAttribute('aria-disabled', 'true')
		await item.hover()
		await expect(page.getByRole('tooltip')).toHaveText('A document keeps at least one page')
		// A real press: `force` only skips the actionability check, which counts aria-disabled.
		await item.click({ force: true })
		await expect(confirmation(page)).toBeHidden()
		expect(await pageNames(page)).toEqual(['Page 1'])
		expect(await readHistory(page)).toEqual(history)
		expect(dialogs()).toBe(0)
	})
})

test.describe('Deleting a page from the list', () => {
	test('A deletion from the list is one undo step', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Target', 'Page 3'], [[], [base('B', 300, 300)], []]))
		await switchPage(page, 'p2')
		await pageAction(page, 'Target', 'delete')
		await page
			.getByRole('dialog', { name: 'Delete page' })
			.getByRole('button', { name: 'Delete' })
			.click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 3'])
		await undo(page)
		expect(await pageNames(page)).toEqual(['Page 1', 'Target', 'Page 3'])
		expect(await currentPage(page)).toBe('p2')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['B'])
		await expect(pageControl(page)).toHaveText('Target')
		await redo(page)
		expect(await pageNames(page)).toEqual(['Page 1', 'Page 3'])
		await expect(pageControl(page)).not.toHaveText('Target')
	})
})

test.describe('Reordering the pages in the list', () => {
	const center = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

	/** Presses the row `from`, moves the pointer in steps to `to` and leaves the button down. */
	async function dragRow(page: Page, from: string, to: { x: number; y: number }): Promise<void> {
		const start = center(await boxOf(pageRow(page, from)))
		await page.mouse.move(start.x, start.y)
		await page.mouse.down()
		await page.mouse.move(to.x, to.y, { steps: 8 })
	}

	test('A drag moves a row to the front', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B', 'C']))
		const history = await readHistory(page)
		await openPageList(page)
		const a = await boxOf(pageRow(page, 'A'))
		await dragRow(page, 'C', { x: a.x + a.width / 2, y: a.y + 3 })
		await page.mouse.up()
		await expect.poll(() => pageNames(page)).toEqual(['C', 'A', 'B'])
		expect(await pageListNames(page)).toEqual(['C', 'A', 'B'])
		expect(await currentPage(page)).toBe('p1')
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
	})

	test('A drag released at its place changes nothing', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B', 'C']))
		const history = await readHistory(page)
		await openPageList(page)
		const b = center(await boxOf(pageRow(page, 'B')))
		await dragRow(page, 'B', { x: b.x, y: b.y + 8 })
		await page.mouse.move(b.x, b.y + 2, { steps: 4 })
		await page.mouse.up()
		expect(await pageNames(page)).toEqual(['A', 'B', 'C'])
		expect(await currentPage(page)).toBe('p1')
		expect(await readHistory(page)).toEqual(history)
	})

	test('Escape cancels a drag', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B', 'C']))
		const history = await readHistory(page)
		await openPageList(page)
		const a = await boxOf(pageRow(page, 'A'))
		await dragRow(page, 'C', { x: a.x + a.width / 2, y: a.y + 3 })
		await page.keyboard.press('Escape')
		// Escape is the drag's: it cancels the drag and leaves the list open.
		await expect(pageListMenu(page)).toBeVisible()
		await page.mouse.up()
		await expect(pageListMenu(page)).toBeVisible()
		expect(await pageListNames(page)).toEqual(['A', 'B', 'C'])
		expect(await pageNames(page)).toEqual(['A', 'B', 'C'])
		expect(await currentPage(page)).toBe('p1')
		expect(await readHistory(page)).toEqual(history)
	})
})

test.describe('Reordering the pages in the list', () => {
	test('Move up and Move down', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B', 'C']))
		await pageAction(page, 'C', 'moveUp')
		await expect.poll(() => pageNames(page)).toEqual(['A', 'C', 'B'])
		expect(await pageListNames(page)).toEqual(['A', 'C', 'B'])
		await pageAction(page, 'A', 'moveDown')
		await expect.poll(() => pageNames(page)).toEqual(['C', 'A', 'B'])
		expect(await pageListNames(page)).toEqual(['C', 'A', 'B'])
		expect(await currentPage(page)).toBe('p1')
	})

	test('Move up and Move down are disabled at the ends', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B', 'C']))
		const history = await readHistory(page)
		await openPageList(page)
		await pageActions(page, 'A').click()
		const up = pageActionItem(page, 'moveUp')
		await expect(up).toHaveAttribute('aria-disabled', 'true')
		await expect(pageActionItem(page, 'moveDown')).not.toHaveAttribute('aria-disabled', 'true')
		await up.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Already the first page')
		await up.click({ force: true })
		await page.keyboard.press('Escape')
		await expect(pageActionsMenu(page)).toBeHidden()
		await pageActions(page, 'C').click()
		const down = pageActionItem(page, 'moveDown')
		await expect(down).toHaveAttribute('aria-disabled', 'true')
		await expect(pageActionItem(page, 'moveUp')).not.toHaveAttribute('aria-disabled', 'true')
		await down.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Already the last page')
		await down.click({ force: true })
		expect(await pageNames(page)).toEqual(['A', 'B', 'C'])
		expect(await readHistory(page)).toEqual(history)
	})
})

test.describe('Reordering the pages in the list', () => {
	test('A reorder from the list is one undo step', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B', 'C']))
		await openPageList(page)
		const a = await boxOf(pageRow(page, 'A'))
		const c = await boxOf(pageRow(page, 'C'))
		await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
		await page.mouse.down()
		await page.mouse.move(a.x + a.width / 2, a.y + 3, { steps: 8 })
		await page.mouse.up()
		await expect.poll(() => pageNames(page)).toEqual(['C', 'A', 'B'])
		await undo(page)
		expect(await pageNames(page)).toEqual(['A', 'B', 'C'])
		expect(await pageListNames(page)).toEqual(['A', 'B', 'C'])
		await redo(page)
		expect(await pageNames(page)).toEqual(['C', 'A', 'B'])
		await pageAction(page, 'A', 'moveDown')
		await expect.poll(() => pageNames(page)).toEqual(['C', 'B', 'A'])
		await undo(page)
		expect(await pageNames(page)).toEqual(['C', 'A', 'B'])
		expect(await pageListNames(page)).toEqual(['C', 'A', 'B'])
	})
})

test.describe('The page list works with the keyboard', () => {
	/** The text of the element that has the focus: a row's name, or the create row's words. */
	const focusedText = (page: Page) =>
		page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')

	test('The keyboard opens the list on the current page', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await switchPage(page, 'p2')
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Target')).toBeFocused()
	})

	test('The arrows, Home and End move between the rows', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await expect(pageRow(page, 'Today')).toBeFocused()
		const reached: string[] = []
		for (const key of [
			'ArrowDown',
			'ArrowDown',
			'ArrowDown',
			'ArrowDown',
			'End',
			'Home',
			'ArrowUp',
		]) {
			await page.keyboard.press(key)
			reached.push(await focusedText(page))
		}
		expect(reached).toEqual([
			'Target',
			'Detail',
			'Create a new page',
			'Today',
			'Create a new page',
			'Today',
			'Create a new page',
		])
	})

	test('Enter chooses the focused page', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await expect(pageRow(page, 'Today')).toBeFocused()
		await page.keyboard.press('ArrowDown')
		await page.keyboard.press('Enter')
		await expect.poll(() => currentPage(page)).toBe('p2')
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Target')).toBeFocused()
	})

	test('Enter on the create row creates a page', async ({ page }) => {
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		await page.keyboard.press('End')
		await page.keyboard.press('Enter')
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		const [, second] = await pageIds(page)
		expect(await currentPage(page)).toBe(second)
		await expect(pageCreateRow(page)).toBeFocused()
	})

	test('Tab closes the list', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await expect(pageRow(page, 'Today')).toBeFocused()
		await page.keyboard.press('Tab')
		await expect(pageListMenu(page)).toBeHidden()
		await expect(pageControl(page)).toHaveAttribute('aria-expanded', 'false')
		expect(await currentPage(page)).toBe('p1')
	})
})

test.describe('The page list works with the keyboard', () => {
	/** Opens the list from the keyboard and moves the focus down to the row at `index`. */
	async function focusRow(page: Page, index: number): Promise<void> {
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await expect(pageListMenu(page)).toBeVisible()
		for (let i = 0; i < index; i++) await page.keyboard.press('ArrowDown')
	}

	/** Presses the down arrow `n` times. */
	async function down(page: Page, n: number): Promise<void> {
		for (let i = 0; i < n; i++) await page.keyboard.press('ArrowDown')
	}

	test('The actions are reached with the keyboard', async ({ page }) => {
		await seed(page, pagesNamed(['Today']))
		await focusRow(page, 0)
		await expect(pageRow(page, 'Today')).toBeFocused()
		await page.keyboard.press('ArrowRight')
		await expect(pageActions(page, 'Today')).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(pageActionItem(page, 'rename')).toBeFocused()
		await page.keyboard.press('ArrowDown')
		await expect(pageActionItem(page, 'duplicate')).toBeFocused()
		await page.keyboard.press('Enter')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Today copy'])
		const [, copy] = await pageIds(page)
		expect(await currentPage(page)).toBe(copy)
	})

	test('Rename with the keyboard', async ({ page }) => {
		await focusRow(page, 0)
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('Enter')
		await expect(pageActionItem(page, 'rename')).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(pageNameField(page)).toBeFocused()
		await page.keyboard.type('Today')
		await page.keyboard.press('Enter')
		await expect.poll(() => pageNames(page)).toEqual(['Today'])
		await expect(pageRow(page, 'Today')).toBeFocused()
	})

	test('Move up from the keyboard keeps the focus on the page', async ({ page }) => {
		await seed(page, pagesNamed(['A', 'B', 'C']))
		await focusRow(page, 2)
		await expect(pageRow(page, 'C')).toBeFocused()
		for (const order of [
			['A', 'C', 'B'],
			['C', 'A', 'B'],
		]) {
			await page.keyboard.press('ArrowRight')
			await page.keyboard.press('Enter')
			await expect(pageActionItem(page, 'rename')).toBeFocused()
			await down(page, 5)
			await expect(pageActionItem(page, 'moveUp')).toBeFocused()
			await page.keyboard.press('Enter')
			await expect.poll(() => pageNames(page)).toEqual(order)
			await expect(pageRow(page, 'C')).toBeFocused()
		}
	})

	test('Escape closes the actions and then the list', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await focusRow(page, 1)
		await page.keyboard.press('ArrowRight')
		// The down arrow on a "..." button opens its menu too (Enter does in the other scenarios).
		await page.keyboard.press('ArrowDown')
		await expect(pageActionItem(page, 'rename')).toBeFocused()
		await page.keyboard.press('Escape')
		await expect(pageActionsMenu(page)).toBeHidden()
		await expect(pageActions(page, 'Target')).toBeFocused()
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		await expect(pageControl(page)).toBeFocused()
	})

	test('The focus is visible in the list', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		/** The focus indicator of an element as its computed style draws it. */
		const ring = (locator: Locator) =>
			locator.evaluate((el) => {
				const s = getComputedStyle(el)
				return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} | ${s.boxShadow}`
			})
		const shown: Record<string, string> = {}
		const hidden: Record<string, string> = {}
		const control = pageControl(page)
		// The keyboard reaches the control from the Display group, through the switches of its panel.
		await page.getByTestId('behavior-button').focus()
		for (let i = 0; i < 12; i++) {
			await page.keyboard.press('Tab')
			if (await control.evaluate((el) => el === document.activeElement)) break
		}
		await expect(control).toBeFocused()
		shown.control = await ring(control)
		await page.keyboard.press('Enter')
		const row = pageRow(page, 'Today')
		await expect(row).toBeFocused()
		shown.row = await ring(row)
		hidden.control = await ring(control)
		await page.keyboard.press('ArrowRight')
		const actions = pageActions(page, 'Today')
		await expect(actions).toBeFocused()
		shown.actions = await ring(actions)
		hidden.row = await ring(row)
		await page.keyboard.press('End')
		const create = pageCreateRow(page)
		await expect(create).toBeFocused()
		shown.create = await ring(create)
		hidden.actions = await ring(actions)
		await page.keyboard.press('ArrowUp')
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('Enter')
		const rename = pageActionItem(page, 'rename')
		await expect(rename).toBeFocused()
		shown.action = await ring(rename)
		hidden.create = await ring(create)
		await page.keyboard.press('ArrowDown')
		await expect(pageActionItem(page, 'duplicate')).toBeFocused()
		hidden.action = await ring(rename)
		for (const name of ['control', 'row', 'actions', 'create', 'action']) {
			expect(shown[name], name).not.toBe(hidden[name])
			expect(shown[name], name).not.toMatch(/^none/)
		}
	})
})

test.describe('Page Up and Page Down change the page', () => {
	test('Page Down shows the next page and Page Up the previous one', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await page.mouse.click(EMPTY.x, EMPTY.y)
		const seen: [string, string][] = []
		for (const key of ['PageDown', 'PageDown', 'PageUp']) {
			await page.keyboard.press(key)
			seen.push([await currentPage(page), ((await pageControl(page).textContent()) ?? '').trim()])
		}
		expect(seen).toEqual([
			['p2', 'Target'],
			['p3', 'Detail'],
			['p2', 'Target'],
		])
	})

	test('The keys stop at the ends', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await page.mouse.click(EMPTY.x, EMPTY.y)
		await page.keyboard.press('PageUp')
		expect(await currentPage(page)).toBe('p1')
		await page.keyboard.press('PageDown')
		await page.keyboard.press('PageDown')
		expect(await currentPage(page)).toBe('p2')
	})

	test('Changing page with the keys is not an undo step', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		const history = await readHistory(page)
		await page.mouse.click(EMPTY.x, EMPTY.y)
		await page.keyboard.press('PageDown')
		expect(await currentPage(page)).toBe('p2')
		expect(await readHistory(page)).toEqual(history)
		expect(await page.title()).toBe(CLEAR)
	})

	test('The keys belong to an open text', async ({ page }) => {
		await seed(page, paged([postIt('P', 300, 300)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		const at = await toScreen(page, { x: 400, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.press('PageDown')
		expect(await currentPage(page)).toBe('page-0')
		expect(await editingId(page)).toBe('P')
		// Once the text is closed the same key changes the page: the press above reached the page.
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		await page.keyboard.press('PageDown')
		expect(await currentPage(page)).toBe('p2')
	})

	test('The keys do nothing under a modal dialog', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await page.getByTestId('help-button').click()
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		await page.keyboard.press('PageDown')
		expect(await currentPage(page)).toBe('p1')
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		// Once the dialog is closed the same key changes the page.
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('help-dialog')).toBeHidden()
		await page.keyboard.press('PageDown')
		expect(await currentPage(page)).toBe('p2')
	})

	test('A modifier leaves the keys alone', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await page.mouse.click(EMPTY.x, EMPTY.y)
		await page.keyboard.press('Shift+PageDown')
		await page.keyboard.press('Alt+PageDown')
		expect(await currentPage(page)).toBe('p1')
		// The same key with no modifier does change the page: the presses above did reach the page.
		await page.keyboard.press('PageDown')
		expect(await currentPage(page)).toBe('p2')
	})

	test('The keys work from a button of the page', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		await pageControl(page).focus()
		await expect(pageListMenu(page)).toBeHidden()
		await page.keyboard.press('PageDown')
		expect(await currentPage(page)).toBe('p2')
		await expect(pageListMenu(page)).toBeHidden()
	})

	test('The keys belong to a presentation', async ({ page }) => {
		const frame = (id: string, x: number) =>
			({ id, kind: 'frame', x, y: 0, w: 1280, h: 720, name: id }) as const
		await seed(
			page,
			paged(
				[frame('A', 0), frame('B', 2000)],
				[{ id: 'page-5', name: 'Page 2', shapes: [frame('C', 0)] }],
				{
					settings: { nonOverlap: true, transition: 'cut' },
				},
			),
		)
		await page.keyboard.press(`${await modifier(page)}+Enter`)
		await expect
			.poll(async () => (await page.evaluate(() => window.__e2e?.presentation()))?.slideId)
			.toBe('A')
		await page.keyboard.press('PageDown')
		await expect
			.poll(async () => (await page.evaluate(() => window.__e2e?.presentation()))?.slideId)
			.toBe('B')
		expect(await currentPage(page)).toBe('page-0')
	})
})

test.describe('A menu command with no key reaches the page through a typed command channel', () => {
	test.beforeEach(async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await seed(page, pagesNamed(['Today', 'Target']))
	})

	test('A valid step-page command is applied', async ({ page }) => {
		const history = await readHistory(page)
		await sendStepPageCommand(page, 'next')
		await expect.poll(() => currentPage(page)).toBe('p2')
		await expect(pageControl(page)).toHaveText('Target')
		expect(await readHistory(page)).toEqual(history)
		expect(await page.title()).toBe(CLEAR)
		await sendStepPageCommand(page, 'next')
		expect(await currentPage(page)).toBe('p2')
		await sendStepPageCommand(page, 'previous')
		await expect.poll(() => currentPage(page)).toBe('p1')
	})

	test('An unknown command is ignored', async ({ page }) => {
		// A frame on the first page, so that a present command would have a slide to show.
		await seed(page, pagesNamed(['Today', 'Target'], [[slideFrame('F', 0)]]))
		const document = await readDocument(page)
		const history = await readHistory(page)
		for (const payload of [
			{ name: 'reload' },
			{ name: 'stepPage', direction: 'up' },
			{ name: 'stepPage', direction: 1 },
			{ name: 'stepPage' },
			{ name: 'stepPage', direction: 'next', extra: true },
			{ name: 'present', from: 'last' },
			{ name: 'present', from: 1 },
			{ name: 'present' },
			{ name: 'present', from: 'first', extra: true },
		]) {
			await sendHostPayload(page, payload)
		}
		expect(await currentPage(page)).toBe('p1')
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual(history)
		expect((await presentation(page))?.running).toBe(false)
		await expect(page.getByRole('alert')).toHaveCount(0)
		// The valid command does act: the payloads above reached the page and were refused.
		await sendStepPageCommand(page, 'next')
		await expect.poll(() => currentPage(page)).toBe('p2')
	})

	test('A valid present command is applied', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target'], [[slideFrame('F', 0)], [slideFrame('G', 0)]]))
		const history = await readHistory(page)
		await sendHostPayload(page, { name: 'present', from: 'first' })
		await expect.poll(async () => (await presentation(page))?.slideId).toBe('F')
		expect((await presentation(page))?.running).toBe(true)
		expect(await readHistory(page)).toEqual(history)
	})

	test('The channel is silent during a presentation', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target'], [[slideFrame('F', 0)], [slideFrame('G', 0)]]))
		const language = (await readDocument(page)).language
		await sendHostPayload(page, { name: 'present', from: 'first' })
		await expect.poll(async () => (await presentation(page))?.slideId).toBe('F')
		await sendHostPayload(page, { name: 'setLanguage', language: 'fr' })
		await sendStepPageCommand(page, 'next')
		expect((await presentation(page))?.slideId).toBe('F')
		expect(await currentPage(page)).toBe('p1')
		await page.keyboard.press('Escape')
		expect((await presentation(page))?.running).toBe(false)
		expect((await readDocument(page)).language).toBe(language)
		expect(await currentPage(page)).toBe('p1')
	})
})

/** A frame of 1280 by 720, named after its id. */
function slideFrame(id: string, x: number) {
	return { id, kind: 'frame', x, y: 0, w: 1280, h: 720, name: id } as const
}

/** What the test hook says about the presentation. */
async function presentation(page: Page) {
	return page.evaluate(() => window.__e2e?.presentation())
}

test.describe('The page control fits a narrow window', () => {
	const LONG = 'A long page name that goes on and on, far past what the compact control can show'

	/** Is the name of the control cut: on one line and wider than its box? */
	const nameOf = (page: Page) => pageControl(page).locator('.page-control-name')
	const cut = (locator: Locator) =>
		locator.evaluate((el) => {
			const s = getComputedStyle(el)
			return {
				ellipsis: s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth,
				oneLine: s.whiteSpace === 'nowrap',
			}
		})

	test('A short name is shown whole', async ({ page }) => {
		await expect(pageControl(page)).toHaveText('Page 1')
		expect((await cut(nameOf(page))).ellipsis).toBe(false)
	})

	test('A long name is cut with an ellipsis', async ({ page }) => {
		expect(LONG).toHaveLength(80)
		await seed(page, pagesNamed([LONG]))
		const box = await boxOf(pageControl(page))
		expect(box.width).toBeLessThanOrEqual(200)
		expect(await cut(nameOf(page))).toEqual({ ellipsis: true, oneLine: true })
		await expect(pageControl(page)).toHaveAccessibleName(`Page: ${LONG}`)
		await pageControl(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText(LONG)
	})

	test('A narrow window keeps the control and the list whole', async ({ page }) => {
		for (const width of [360, 320]) {
			await page.setViewportSize({ width, height: 480 })
			await seed(page, pagesNamed([LONG, 'Target']))
			await openPageList(page)
			const control = await boxOf(pageControl(page))
			const list = await boxOf(pageListMenu(page))
			const bar = await boxOf(page.getByTestId('toolbar'))
			const palette = await boxOf(page.getByTestId('palette'))
			for (const [name, b] of [
				['control', control],
				['list', list],
			] as const) {
				expect(b.x, `${name} at ${width}`).toBeGreaterThanOrEqual(0)
				expect(b.y, `${name} at ${width}`).toBeGreaterThanOrEqual(0)
				expect(b.x + b.width, `${name} at ${width}`).toBeLessThanOrEqual(width)
				expect(b.y + b.height, `${name} at ${width}`).toBeLessThanOrEqual(480)
			}
			expect(control.y).toBeGreaterThanOrEqual(bar.y + bar.height)
			expect(control.x).toBeGreaterThanOrEqual(palette.x + palette.width)
			expect((await cut(nameOf(page))).ellipsis, `control at ${width}`).toBe(true)
			// The row of the long name is cut too, with the full name in its tooltip.
			const row = pageListMenu(page).getByRole('menuitemradio').first()
			expect((await cut(row.locator('.page-row-name'))).ellipsis, `row at ${width}`).toBe(true)
			await row.hover()
			await expect(page.getByRole('tooltip')).toHaveText(LONG)
			await page.keyboard.press('Escape')
		}
	})
})

test.describe('The page control and its list are accessible', () => {
	test('The roles and the names are exposed', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target']))
		const control = page.getByRole('button', { name: 'Page: Today' })
		await control.click()
		await expect(control).toHaveAttribute('aria-haspopup', 'menu')
		await expect(control).toHaveAttribute('aria-expanded', 'true')
		const list = page.getByRole('menu', { name: 'Pages' })
		await expect(list).toBeVisible()
		const listId = await list.getAttribute('id')
		expect(listId).toBeTruthy()
		await expect(control).toHaveAttribute('aria-controls', listId ?? '')
		await expect(list.getByRole('menuitemradio', { name: 'Today' })).toHaveAttribute(
			'aria-checked',
			'true',
		)
		await expect(list.getByRole('menuitemradio', { name: 'Target' })).toHaveAttribute(
			'aria-checked',
			'false',
		)
		await expect(list.getByRole('menuitem', { name: 'Create a new page' })).toBeVisible()
		const actions = list.getByRole('menuitem', { name: 'Actions for Target' })
		await expect(actions).toHaveAttribute('aria-haspopup', 'menu')
		await expect(actions).toHaveAttribute('aria-expanded', 'false')
		await actions.click()
		await expect(actions).toHaveAttribute('aria-expanded', 'true')
		const menu = page.getByRole('menu', { name: 'Actions for Target' })
		await expect(menu.getByRole('menuitem')).toHaveCount(7)
		await menu.getByRole('menuitem', { name: 'Rename' }).click()
		await expect(page.getByRole('textbox', { name: 'Page name' })).toBeFocused()
	})

	test('The colors meet WCAG AA', async ({ page }) => {
		await seed(page, pagesNamed(['Today', 'Target', 'Detail']))
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await page.keyboard.press('ArrowDown')
		// The current row (Today) is highlighted and the focus is on another row (Target).
		await expect(pageRow(page, 'Target')).toBeFocused()
		const ratios = await page.evaluate(() => {
			const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
			const lum = (c: string) => {
				const [r = 0, g = 0, b = 0] = rgb(c).map((v) => {
					const s = v / 255
					return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
				})
				return 0.2126 * r + 0.7152 * g + 0.0722 * b
			}
			const ratio = (a: string, b: string) => {
				const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]
				return (hi + 0.05) / (lo + 0.05)
			}
			/** The first opaque background of an element or of its ancestors. */
			const background = (el: Element | null): string => {
				for (let e = el; e; e = e.parentElement) {
					const c = getComputedStyle(e).backgroundColor
					if (!/rgba\([^)]*,\s*0\)$/.test(c) && c !== 'transparent') return c
				}
				return 'rgb(255, 255, 255)'
			}
			const text = (el: Element) => ratio(getComputedStyle(el).color, background(el))
			const q = (s: string) => [...document.querySelectorAll(s)]
			const list = document.querySelector('[data-testid="page-list"]')
			const focused = document.activeElement as Element
			return {
				control: text(document.querySelector('[data-testid="page-control"]') as Element),
				rows: q('[data-testid="page-list"] [role="menuitemradio"]').map(text),
				create: text(document.querySelector('[data-testid="page-create"]') as Element),
				ring: ratio(getComputedStyle(focused).outlineColor, background(list)),
				ringStyle: getComputedStyle(focused).outlineStyle,
			}
		})
		expect(ratios.control).toBeGreaterThanOrEqual(4.5)
		expect(ratios.rows).toHaveLength(3)
		for (const r of ratios.rows) expect(r).toBeGreaterThanOrEqual(4.5)
		expect(ratios.create).toBeGreaterThanOrEqual(4.5)
		expect(ratios.ringStyle).not.toBe('none')
		expect(ratios.ring).toBeGreaterThanOrEqual(3)
		// The enabled actions of the menu of actions.
		await pageActions(page, 'Target').click()
		const actions = await pageActionsMenu(page)
			.locator('[role="menuitem"]:not([aria-disabled="true"])')
			.evaluateAll((items) =>
				items.map((el) => [
					getComputedStyle(el).color,
					getComputedStyle(el.parentElement as Element).backgroundColor,
				]),
			)
		expect(actions).toHaveLength(7)
		const lum = (c: string) => {
			const [r = 0, g = 0, b = 0] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
				const s = Number(v) / 255
				return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
			})
			return 0.2126 * r + 0.7152 * g + 0.0722 * b
		}
		for (const [fg = '', bg = ''] of actions) {
			const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x) as [number, number]
			expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(4.5)
		}
	})
})

test.describe('Setting the background color of a page from its menu', () => {
	/** The swatches of the palette in the dialog: the neutrals and the light tones. */
	const paletteSwatches = (dialog: Locator) => dialog.locator('[data-testid^="color-"]')

	test('The background dialog opens from the menu of actions', async ({ page }) => {
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await expect(
			page.getByRole('dialog', { name: 'Background color of the page “Page 1”' }),
		).toBeVisible()
		const defaultSwatch = dialog.getByTestId('page-background-default')
		await expect(defaultSwatch).toHaveAccessibleName('Default')
		const names = await paletteSwatches(dialog).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('aria-label')),
		)
		expect(names).toEqual([
			'Black',
			'Grey',
			'White',
			'Light red',
			'Light orange',
			'Light ochre',
			'Light olive',
			'Light green',
			'Light emerald',
			'Light turquoise',
			'Light blue',
			'Light indigo',
			'Light violet',
			'Light magenta',
			'Light pink',
		])
		await expect(dialog.getByRole('group', { name: 'Document colors' })).toHaveCount(0)
		await expect(dialog.getByTestId('page-background-custom')).toBeVisible()
		await expect(dialog.getByTestId('page-background-hex')).toHaveValue('#f2f2f2')
		await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
		await expect(defaultSwatch).toHaveAttribute('aria-pressed', 'true')
		await expect(defaultSwatch).toBeFocused()
		await expect(pageActionsMenu(page)).toBeHidden()
	})

	test('Choosing a light tone colors the board', async ({ page }) => {
		const before = await readHistory(page)
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByRole('button', { name: 'Light blue', exact: true }).click()
		await expect(dialog).toBeHidden()
		await expect.poll(() => boardBackground(page)).toBe('#d6edfe')
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
	})

	test('Default gives back the board grey', async ({ page }) => {
		await seed(page, pagedWithBackgrounds([], [], ['#d6edfe']))
		await expect.poll(() => boardBackground(page)).toBe('#d6edfe')
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-default').click()
		await expect(dialog).toBeHidden()
		await expect.poll(() => boardBackground(page)).toBe('#f2f2f2')
		expect(await pageBackgrounds(page)).toEqual({ 'page-0': {} })
	})

	test('The current background is pressed', async ({ page }) => {
		await seed(page, pagedWithBackgrounds([], [], ['#ece5fe']))
		const dialog = await openBackgroundDialog(page, 'Page 1')
		const violet = dialog.getByRole('button', { name: 'Light violet', exact: true })
		await expect(violet).toHaveAttribute('aria-pressed', 'true')
		await expect(violet).toBeFocused()
		await expect(dialog.locator('[aria-pressed="true"]')).toHaveCount(1)
		await expect(dialog.getByTestId('page-background-hex')).toHaveValue('#ece5fe')
	})

	test('A free hex is applied', async ({ page }) => {
		const before = await readHistory(page)
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-hex').fill(' #1F2A44 ')
		await dialog.getByTestId('page-background-hex').press('Enter')
		await expect(dialog).toBeHidden()
		await expect.poll(() => boardBackground(page)).toBe('#1f2a44')
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
	})

	test('An invalid hex is refused', async ({ page }) => {
		const before = await readHistory(page)
		const dialog = await openBackgroundDialog(page, 'Page 1')
		const field = dialog.getByTestId('page-background-hex')
		await field.fill('#12345')
		await field.press('Enter')
		const message = dialog.getByText('Enter a color as #rrggbb.')
		await expect(message).toBeVisible()
		await expect(field).toHaveAttribute('aria-invalid', 'true')
		const messageId = await message.getAttribute('id')
		expect(messageId).toBeTruthy()
		await expect(field).toHaveAttribute('aria-describedby', messageId ?? '')
		await expect(dialog).toBeVisible()
		expect(await boardBackground(page)).toBe('#f2f2f2')
		expect(await readHistory(page)).toEqual(before)
	})

	test('Editing the hex removes the message', async ({ page }) => {
		const dialog = await openBackgroundDialog(page, 'Page 1')
		const field = dialog.getByTestId('page-background-hex')
		await field.fill('#zzz')
		await field.press('Enter')
		await expect(dialog.getByText('Enter a color as #rrggbb.')).toBeVisible()
		await field.press('a')
		await expect(dialog.getByText('Enter a color as #rrggbb.')).toHaveCount(0)
		await expect(field).not.toHaveAttribute('aria-invalid', 'true')
	})

	test('The color chooser applies its color', async ({ page }) => {
		const before = await readHistory(page)
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-custom').fill('#336699')
		await expect(dialog).toBeHidden()
		await expect.poll(() => boardBackground(page)).toBe('#336699')
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
	})

	test('The background of another page is set without switching', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		const dialog = await openBackgroundDialog(page, 'Page 2')
		await dialog.getByRole('button', { name: 'Light red', exact: true }).click()
		await expect(dialog).toBeHidden()
		expect(await currentPage(page)).toBe('p1')
		expect(await boardBackground(page)).toBe('#f2f2f2')
		await expect
			.poll(() => pageBackgrounds(page))
			.toEqual({ p1: {}, p2: { background: '#ffe2df' } })
		await switchPage(page, 'p2')
		await expect.poll(() => boardBackground(page)).toBe('#ffe2df')
	})

	test('Escape closes the background dialog without a change', async ({ page }) => {
		const before = await readHistory(page)
		let dialog = await openBackgroundDialog(page, 'Page 1')
		await page.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByRole('button', { name: 'Close' }).click()
		await expect(dialog).toBeHidden()
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		expect(await boardBackground(page)).toBe('#f2f2f2')
		expect(await readHistory(page)).toEqual(before)
	})

	test('Choosing the current background adds no step', async ({ page }) => {
		await seed(page, pagedWithBackgrounds([base('B', 300, 300, 300, 300)], [], ['#d6edfe']))
		await drag(page, { x: 450, y: 450 }, { x: 500, y: 450 })
		await expect.poll(async () => (await readShape(page, 'B')).x).toBe(350)
		await undo(page)
		await expect.poll(async () => (await readShape(page, 'B')).x).toBe(300)
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByRole('button', { name: 'Light blue', exact: true }).click()
		await expect(dialog).toBeHidden()
		expect((await readHistory(page)).redo).toBe(1)
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		await redo(page)
		await expect.poll(async () => (await readShape(page, 'B')).x).toBe(350)
		expect(await boardBackground(page)).toBe('#d6edfe')
	})

	test('The background dialog works with the keyboard', async ({ page }) => {
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('Enter')
		await expect(pageActionItem(page, 'rename')).toBeFocused()
		await page.keyboard.press('ArrowDown')
		await page.keyboard.press('ArrowDown')
		await expect(pageActionItem(page, 'background')).toBeFocused()
		await page.keyboard.press('Enter')
		const dialog = backgroundDialog(page)
		await expect(dialog.getByTestId('page-background-default')).toBeFocused()
		const green = dialog.getByRole('button', { name: 'Light green', exact: true })
		for (let i = 0; i < 20; i++) {
			if (await green.evaluate((el) => el === document.activeElement)) break
			await page.keyboard.press('Tab')
		}
		await expect(green).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(dialog).toBeHidden()
		await expect.poll(() => boardBackground(page)).toBe('#d9f2d3')
		await expect(pageRow(page, 'Page 1')).toBeFocused()
	})

	test('The background dialog shows the document colors', async ({ page }) => {
		await seed(
			page,
			paged([], [], {
				documentColors: [
					{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
					{ slot: 4, hex: '#c0392b' },
				],
			}),
		)
		const dialog = await openBackgroundDialog(page, 'Page 1')
		const group = dialog.getByRole('group', { name: 'Document colors' })
		await expect(group).toBeVisible()
		expect(
			await group
				.getByRole('button')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
		).toEqual(['Brand', '#c0392b'])
		// After the light tones, in the order of the dialog.
		const after = await dialog.evaluate((root) => {
			const pink = root.querySelector('[aria-label="Light pink"]')
			const group = root.querySelector('[role="group"]')
			return !!pink && !!group && !!(pink.compareDocumentPosition(group) & 4)
		})
		expect(after).toBe(true)
	})

	test('The background dialog exposes its roles and names', async ({ page }) => {
		await seed(page, pagesNamed(['Target'], [[base('B', 100, 100, 300, 300)]]))
		const dialog = await openBackgroundDialog(page, 'Target')
		await expect(
			page.getByRole('dialog', { name: 'Background color of the page “Target”' }),
		).toBeVisible()
		const swatches = dialog.locator(
			'[data-testid^="color-"], [data-testid="page-background-default"]',
		)
		expect(await swatches.count()).toBe(16)
		for (const pressed of await swatches.evaluateAll((nodes) =>
			nodes.map((n) => [n.tagName, n.getAttribute('aria-pressed')]),
		)) {
			expect(pressed[0]).toBe('BUTTON')
			expect(['true', 'false']).toContain(pressed[1])
		}
		await expect(dialog.getByRole('textbox', { name: 'Hex code' })).toBeVisible()
		const at = await toScreen(page, { x: 110, y: 390 })
		await page.mouse.click(at.x, at.y)
		expect(await selectedIds(page)).toEqual([])
	})
})

test.describe('A background chosen among the document colors follows its slot', () => {
	test('Choosing a document color references its slot', async ({ page }) => {
		await setDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('doc-color-2').click()
		await expect(dialog).toBeHidden()
		await expect.poll(() => boardBackground(page)).toBe('#336699')
		await openBackgroundDialog(page, 'Page 1')
		await expect(dialog.getByTestId('doc-color-2')).toHaveAttribute('aria-pressed', 'true')
		await expect(dialog.locator('[aria-pressed="true"]')).toHaveCount(1)
	})

	test('Changing the slot recolors the background of every page that references it', async ({
		page,
	}) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		await setDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		for (const name of ['Page 1', 'Page 2']) {
			const dialog = await openBackgroundDialog(page, name)
			await dialog.getByTestId('doc-color-2').click()
			await expect(dialog).toBeHidden()
		}
		await page.keyboard.press('Escape')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect.poll(() => boardBackground(page)).toBe('#aa3300')
		expect(await currentPage(page)).toBe('p1')
		await switchPage(page, 'p2')
		await expect.poll(() => boardBackground(page)).toBe('#aa3300')
	})

	test('Clearing the slot keeps the background', async ({ page }) => {
		await setDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('doc-color-2').click()
		await expect(dialog).toBeHidden()
		await escapePageListAfterDialog(page)
		await openProperties(page)
		await colorClear(page, 2).click()
		await applyProperties(page)
		await expect.poll(() => boardBackground(page)).toBe('#336699')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect.poll(async () => (await readDocumentColors(page)).length).toBe(1)
		expect(await boardBackground(page)).toBe('#336699')
	})

	test('Another choice drops the reference', async ({ page }) => {
		await setDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		let dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('doc-color-2').click()
		await expect(dialog).toBeHidden()
		dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByRole('button', { name: 'Light red', exact: true }).click()
		await expect(dialog).toBeHidden()
		await escapePageListAfterDialog(page)
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect.poll(async () => (await readDocumentColors(page))[0]?.hex).toBe('#aa3300')
		expect(await boardBackground(page)).toBe('#ffe2df')
	})

	test('A matching hex without a reference does not follow the slot', async ({ page }) => {
		await setDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-hex').fill('#336699')
		await dialog.getByTestId('page-background-hex').press('Enter')
		await expect(dialog).toBeHidden()
		await escapePageListAfterDialog(page)
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect.poll(async () => (await readDocumentColors(page))[0]?.hex).toBe('#aa3300')
		expect(await boardBackground(page)).toBe('#336699')
	})
})
