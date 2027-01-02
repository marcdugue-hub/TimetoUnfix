import { expect, type Locator, type Page } from '@playwright/test'
import type { Document, Group, Shape } from '../../../apps/editor/src/core-pkg/board'
import { readDocument } from './editor'

/**
 * The pages of a document through the test hook (change `pages-model`): the controls belong to
 * `pages-ui`, so the six page operations are driven by the hook; every other gesture of a test is
 * real.
 */
export interface PageList {
	pages: { id: string; name: string; background?: string; backgroundSlot?: number }[]
	current: string
}

/** The pages of the document, in order, and the current page. */
export async function pageList(page: Page): Promise<PageList> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.pages()
	})
}

/** The names of the pages, in order. */
export async function pageNames(page: Page): Promise<string[]> {
	return (await pageList(page)).pages.map((p) => p.name)
}

/** The ids of the pages, in order. */
export async function pageIds(page: Page): Promise<string[]> {
	return (await pageList(page)).pages.map((p) => p.id)
}

/** The id of the current page. */
export async function currentPage(page: Page): Promise<string> {
	return (await pageList(page)).current
}

/** The id of the page at a position of the list (0 for the first). */
export async function pageAt(page: Page, index: number): Promise<string> {
	const id = (await pageList(page)).pages[index]?.id
	if (id === undefined) throw new Error(`no page at ${index}`)
	return id
}

export async function createPage(page: Page, name?: string): Promise<void> {
	await page.evaluate((n) => window.__e2e?.createPage(n), name)
}

export async function renamePage(page: Page, id: string, name: string): Promise<void> {
	await page.evaluate(([i, n]) => window.__e2e?.renamePage(i, n), [id, name] as const)
}

export async function deletePage(page: Page, id: string): Promise<void> {
	await page.evaluate((i) => window.__e2e?.deletePage(i), id)
}

export async function duplicatePage(page: Page, id: string, name?: string): Promise<void> {
	await page.evaluate(([i, n]) => window.__e2e?.duplicatePage(i, n), [id, name] as const)
}

export async function reorderPage(page: Page, id: string, index: number): Promise<void> {
	await page.evaluate(([i, n]) => window.__e2e?.reorderPage(i, n), [id, index] as const)
}

export async function switchPage(page: Page, id: string): Promise<void> {
	await page.evaluate((i) => window.__e2e?.switchPage(i), id)
}

/** The shapes of the page `id`, wherever it is: the current page or a parked one. */
export async function pageShapes(page: Page, id: string): Promise<Shape[]> {
	const doc = await readDocument(page)
	if ((await currentPage(page)) === id) return doc.shapes
	const found = (doc.pages ?? []).find((p) => p.id === id)
	if (!found) throw new Error(`no page ${id}`)
	return found.shapes ?? []
}

/** The groups of the page `id`, wherever it is. */
export async function pageGroups(page: Page, id: string): Promise<Group[]> {
	const doc = await readDocument(page)
	if ((await currentPage(page)) === id) return doc.groups ?? []
	return (doc.pages ?? []).find((p) => p.id === id)?.groups ?? []
}

/** A page of a seeded document. */
export interface SeedPage {
	id: string
	name: string
	shapes: Shape[]
	groups?: Group[]
}

/**
 * A document of several pages for `seed`: the first page (`page-0`, "Page 1") is current and holds
 * `first`; the others are parked with their own content.
 */
export function paged(first: Shape[], others: SeedPage[], rest: Partial<Document> = {}): Document {
	return {
		nextId: 100,
		...rest,
		shapes: first,
		pages: [
			{ id: 'page-0', name: 'Page 1', shapes: [] },
			...others.map((p) => ({ ...p, groups: p.groups ?? [] })),
		],
	}
}

/**
 * The page control and its list (change `pages-ui`, design D11): locators by test id and role, so
 * that a test drives the pages with real mouse and keyboard gestures. The names of the rows are
 * data of the document, the same in both languages.
 */

/** The button at the top left of the board that shows the current page. */
export function pageControl(page: Page): Locator {
	return page.getByTestId('page-control')
}

/** The page list, the menu that the control opens. */
export function pageListMenu(page: Page): Locator {
	return page.getByTestId('page-list')
}

/**
 * Closes the page list with Escape once a dialog of a page has closed: the focus comes back to the
 * list after the dialog closes (spec `pages`), and only then does Escape reach the list, so the
 * press waits for it (change ci-online, design D7).
 */
export async function escapePageListAfterDialog(page: Page): Promise<void> {
	await expect
		.poll(() =>
			page.evaluate(() => document.activeElement?.closest('[data-testid="page-list"]') != null),
		)
		.toBe(true)
	await page.keyboard.press('Escape')
	await expect(pageListMenu(page)).toBeHidden()
}

/** Opens the page list with a press on the control, when it is closed. */
export async function openPageList(page: Page): Promise<void> {
	if ((await pageControl(page).getAttribute('aria-expanded')) !== 'true') {
		await pageControl(page).click()
	}
	await expect(pageListMenu(page)).toBeVisible()
}

/** The line of a page in the list: its row and its "..." button. */
export function pageLine(page: Page, name: string): Locator {
	return pageListMenu(page)
		.getByTestId('page-line')
		.filter({ has: page.getByRole('menuitemradio', { name, exact: true }) })
}

/** The row of a page in the list, by its name. */
export function pageRow(page: Page, name: string): Locator {
	return pageListMenu(page).getByRole('menuitemradio', { name, exact: true })
}

/** The "..." button of the row of a page. */
export function pageActions(page: Page, name: string): Locator {
	return pageLine(page, name).getByTestId('page-actions')
}

/** The row "Create a new page". */
export function pageCreateRow(page: Page): Locator {
	return pageListMenu(page).getByTestId('page-create')
}

/** The menu of actions that a "..." button opens. */
export function pageActionsMenu(page: Page): Locator {
	return page.getByTestId('page-actions-menu')
}

export type PageActionName =
	| 'rename'
	| 'duplicate'
	| 'background'
	| 'tools'
	| 'delete'
	| 'moveUp'
	| 'moveDown'

/** One action of the open menu of actions. */
export function pageActionItem(page: Page, action: PageActionName): Locator {
	return pageActionsMenu(page).getByTestId(`page-action-${action}`)
}

/** Opens the list if needed, opens the menu of actions of a page, and presses one action. */
export async function pageAction(page: Page, name: string, action: PageActionName): Promise<void> {
	await openPageList(page)
	await pageActions(page, name).click()
	await expect(pageActionsMenu(page)).toBeVisible()
	await pageActionItem(page, action).click()
}

/** The names the rows of the open list show, in order. */
export async function pageListNames(page: Page): Promise<string[]> {
	return pageListMenu(page)
		.getByRole('menuitemradio')
		.evaluateAll((rows) => rows.map((row) => row.textContent?.trim() ?? ''))
}

/** The rename field of the list. */
export function pageNameField(page: Page): Locator {
	return pageListMenu(page).getByTestId('page-name-field')
}

/**
 * A document whose pages are named `names` (ids `p1`, `p2`, ...), the first current; `content[i]`
 * holds the shapes of the page `i`.
 */
export function pagesNamed(names: string[], content: Shape[][] = []): Document {
	return {
		nextId: 100,
		shapes: content[0] ?? [],
		pages: names.map((name, i) => ({
			id: `p${i + 1}`,
			name,
			shapes: i === 0 ? [] : (content[i] ?? []),
			groups: [],
		})),
	}
}

/**
 * The color the board is drawn on, as `#rrggbb` (change `page-background`): the computed
 * background of the board.
 */
export async function boardBackground(page: Page): Promise<string> {
	const rgb = await page.getByTestId('board').evaluate((el) => getComputedStyle(el).backgroundColor)
	const [r, g, b] = (rgb.match(/\d+/g) ?? []).map(Number)
	return `#${[r, g, b].map((v) => (v ?? 0).toString(16).padStart(2, '0')).join('')}`
}

/**
 * The background and the slot of every page, as the core lists the pages, by page id: none for
 * the default background.
 */
export async function pageBackgrounds(
	page: Page,
): Promise<Record<string, { background?: string; backgroundSlot?: number }>> {
	return Object.fromEntries(
		(await pageList(page)).pages.map((p) => [
			p.id,
			{
				...(p.background ? { background: p.background } : {}),
				...(p.backgroundSlot ? { backgroundSlot: p.backgroundSlot } : {}),
			},
		]),
	)
}

/** `paged` with backgrounds: `backgrounds[i]` is the background of the page `i` (0 is current). */
export function pagedWithBackgrounds(
	first: Shape[],
	others: SeedPage[],
	backgrounds: (string | undefined)[],
	rest: Partial<Document> = {},
): Document {
	const doc = paged(first, others, rest)
	return {
		...doc,
		pages: (doc.pages ?? []).map((p, i) =>
			backgrounds[i] === undefined ? p : { ...p, background: backgrounds[i] },
		),
	}
}

/** The background dialog of a page (change `page-background`). */
export function backgroundDialog(page: Page): Locator {
	return page.getByTestId('page-background-dialog')
}

/** Opens the background dialog of a page from the menu of actions of its row. */
export async function openBackgroundDialog(page: Page, name: string): Promise<Locator> {
	await pageAction(page, name, 'background')
	const dialog = backgroundDialog(page)
	await expect(dialog).toBeVisible()
	return dialog
}

/** Sets the background of a page with a swatch of its background dialog, by the swatch's name. */
export async function chooseBackground(page: Page, name: string, swatch: string): Promise<void> {
	const dialog = await openBackgroundDialog(page, name)
	await dialog.getByRole('button', { name: swatch, exact: true }).click()
	await expect(dialog).toBeHidden()
}
