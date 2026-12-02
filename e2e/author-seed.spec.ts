import { expect, type Page, test } from '@playwright/test'
import {
	BASE_TILE_KIND,
	base,
	click,
	connectorIds,
	drawFrom,
	make,
	modifier,
	openEditor,
	openPageList,
	pageCreateRow,
	pageIds,
	pressEscape,
	readDocument,
	readHistory,
	readShapes,
	redo,
	seed,
	selectedIds,
	undo,
} from './helpers'

/**
 * Spec `board-core`, requirement "New ids carry the author seed of the session" (change
 * `author-scoped-ids`, design D3, D4). Under the test hook a page gets a seed only from the URL:
 * `authorSeed=<seed>`, or `authorSeed=auto` for the draw of production. The Base tile of the
 * palette creates a Strongly Aligned Base, so "a Base" has the kind key `BASE_TILE_KIND`.
 */

const R = 'New ids carry the author seed of the session'

/** The ids of the shapes of the current page. */
async function shapeIds(page: Page): Promise<string[]> {
	return (await readShapes(page)).map((s) => s.id)
}

/** Undo then redo: the creation comes back under the same id. */
async function undoRedoKeeps(page: Page, ids: string[]): Promise<void> {
	await undo(page)
	await redo(page)
	expect(await shapeIds(page)).toEqual(ids)
}

test(`${R} › A created shape carries the author seed`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	const id = await make(page, BASE_TILE_KIND, { x: 400, y: 300 })
	expect(id).toBe(`${BASE_TILE_KIND}-ab-0`)
	await undoRedoKeeps(page, [id])
})

test(`${R} › A group and a page carry the author seed`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	const p = await make(page, 'postIt', { x: 300, y: 300 })
	await pressEscape(page)
	const q = await make(page, 'postIt', { x: 800, y: 300 })
	await pressEscape(page)
	expect(p).toMatch(/^postIt-ab-\d+$/)
	expect(q).toMatch(/^postIt-ab-\d+$/)
	await click(page, { x: 300, y: 300 })
	await click(page, { x: 800, y: 300 }, { shift: true })
	expect(await selectedIds(page)).toHaveLength(2)
	await page.keyboard.press(`${await modifier(page)}+g`)
	const groups = (await readDocument(page)).groups ?? []
	expect(groups).toHaveLength(1)
	const group = groups[0]?.id ?? ''
	expect(group).toMatch(/^group-ab-\d+$/)
	await undo(page)
	await redo(page)
	expect(((await readDocument(page)).groups ?? []).map((g) => g.id)).toEqual([group])
	await openPageList(page)
	await pageCreateRow(page).click()
	const pages = await pageIds(page)
	expect(pages).toHaveLength(2)
	expect(pages[1]).toMatch(/^page-ab-\d+$/)
	await undo(page)
	await redo(page)
	expect(await pageIds(page)).toEqual(pages)
})

test(`${R} › A drawn connector carries the author seed`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	await seed(page, { shapes: [base('A', 100, 100), base('B', 600, 100)] })
	await click(page, { x: 200, y: 200 })
	expect(await selectedIds(page)).toEqual(['A'])
	await drawFrom(page, { x: 314, y: 200 }, { x: 700, y: 200 })
	const connectors = await connectorIds(page)
	expect(connectors).toHaveLength(1)
	expect(connectors[0]).toMatch(/^connector-ab-\d+$/)
	await undoRedoKeeps(page, await shapeIds(page))
})

test(`${R} › Two sessions never issue the same id`, async ({ browser }) => {
	const context = await browser.newContext()
	const first = await context.newPage()
	const second = await context.newPage()
	await openEditor(first, '&authorSeed=ab')
	await openEditor(second, '&authorSeed=cd')
	// The same document in both pages, as two windows of one file.
	const doc = { shapes: [base('A', 100, 100)], nextId: 3 }
	await seed(first, doc)
	await seed(second, doc)
	const a = await make(first, BASE_TILE_KIND, { x: 900, y: 300 })
	const c = await make(second, BASE_TILE_KIND, { x: 900, y: 300 })
	expect(a).toBe(`${BASE_TILE_KIND}-ab-3`)
	expect(c).toBe(`${BASE_TILE_KIND}-cd-3`)
	expect(a).not.toBe(c)
	await context.close()
})

test(`${R} › A local session draws its own seed`, async ({ page }) => {
	await openEditor(page, '&authorSeed=auto')
	const id = await make(page, BASE_TILE_KIND, { x: 400, y: 300 })
	expect(id).toMatch(new RegExp(`^${BASE_TILE_KIND}-[a-z][a-z0-9]{3}-0$`))
	await undoRedoKeeps(page, [id])
})

test(`${R} › A page without a seed keeps the plain form`, async ({ page }) => {
	await openEditor(page)
	const id = await make(page, BASE_TILE_KIND, { x: 400, y: 300 })
	expect(id).toBe(`${BASE_TILE_KIND}-0`)
	await undoRedoKeeps(page, [id])
})

test(`${R} › A seed that breaks the rule is ignored`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	// The seed input as a host would send it, fed to the core as it is.
	await page.evaluate(() => window.__e2e?.replay([{ type: 'setAuthorSeed', seed: 'A-1', t: 0 }]))
	const id = await make(page, BASE_TILE_KIND, { x: 400, y: 300 })
	expect(id).toMatch(new RegExp(`^${BASE_TILE_KIND}-ab-`))
	await undoRedoKeeps(page, [id])
})

test(`${R} › Giving the seed is not an undo step`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	const doc = await readDocument(page)
	expect(doc.shapes).toEqual([])
	expect(doc.nextId).toBe(0)
	// The seed was given, though: the next creation carries it.
	const id = await make(page, BASE_TILE_KIND, { x: 400, y: 300 })
	expect(id).toBe(`${BASE_TILE_KIND}-ab-0`)
})
