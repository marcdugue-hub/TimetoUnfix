import { expect, type Page, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	BASE_TILE_KIND,
	chooseBackground,
	click,
	dragShapeBy,
	expectDrawnAsDocument,
	frame,
	make,
	openEditor,
	openPageList,
	openPanel,
	pageAction,
	pageBackgrounds,
	pageCreateRow,
	pageIds,
	pageListMenu,
	pageNames,
	pageRow,
	pageShapes,
	pagesNamed,
	patches,
	postIt,
	pressEscape,
	readHistory,
	readShape,
	readShapes,
	redo,
	relay,
	seed,
	sequenceNames,
	setCamera,
	slideButton,
	undo,
} from './helpers'

/**
 * Change `author-undo` (spec `undo-redo`): in a shared document, undo and redo touch only the
 * author's own steps, and an own step another participant changed since is skipped. Two pages of
 * the app on one board hand their patches to each other through the test hook, numbered in one
 * sequence as a server would relay them (`relay`): no server is needed.
 */

test.use({ locale: 'en-US' })

/** Guides off: a drag lands where the pointer says. */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

/**
 * The first page (author `ab`) and a second page of the same context (author `cd`), both on the
 * document `doc`, the camera at the origin and at half size, so that the whole board shows.
 */
async function pair(page: Page, doc: Document) {
	const other = await page.context().newPage()
	for (const [p, author] of [
		[page, 'ab'],
		[other, 'cd'],
	] as const) {
		await openEditor(p, `&authorSeed=${author}`)
		await seed(p, doc)
		await setCamera(p, { x: 0, y: 0, zoom: 0.5 })
	}
	// The first page is in front: a key held with a click (Shift) reaches the page in front.
	await page.bringToFront()
	return { other, hand: relay(page, other) }
}

/** The names of the frames a page holds on its current page, sorted. */
async function frameNames(page: Page): Promise<string[]> {
	return (await readShapes(page))
		.filter((s) => s.kind === 'frame')
		.map((s) => s.name ?? '')
		.sort()
}

/** The frames "A" and "B" in a row, in that sequence. */
function twoFrames(): Document {
	return {
		nextId: 100,
		settings: FREE,
		shapes: [
			frame({ id: 'A', x: 100, y: 100, w: 320, h: 180, name: 'A' }),
			frame({ id: 'B', x: 600, y: 100, w: 320, h: 180, name: 'B' }),
		],
	}
}

const KEEPS = 'Undo keeps the order of the slides another participant changed'

test(`${KEEPS} › Undo after a remote reorder of the slides keeps the remote order`, async ({
	page,
}) => {
	const { other, hand } = await pair(page, twoFrames())
	await openPanel(other)
	await slideButton(other, 'B', 'up').click()
	await hand(other)
	expect(await sequenceNames(page)).toEqual(['B', 'A'])
	await armTool(page, 'frame')
	await click(page, { x: 300, y: 600 })
	await hand(page)
	expect(await sequenceNames(other)).toEqual(['B', 'A', 'Frame 1'])
	await undo(page)
	await hand(page)
	for (const p of [page, other]) {
		expect(await sequenceNames(p)).toEqual(['B', 'A'])
		expect(await frameNames(p)).toEqual(['A', 'B'])
	}
})

const SKIPS = 'Undo skips a step another participant changed since'

/** One Post-it "P", or two with "Q" below it. */
function notes(two = false): Document {
	return {
		nextId: 100,
		settings: FREE,
		shapes: two ? [postIt('P', 300, 300), postIt('Q', 300, 700)] : [postIt('P', 300, 300)],
	}
}

/** The place of a shape on a page. */
async function placeOf(page: Page, id: string): Promise<{ x: number; y: number }> {
	const s = await readShape(page, id)
	return { x: s.x, y: s.y }
}

/** Both pages draw the shape `id` at `at`, where their document puts it. */
async function expectBothAt(pages: Page[], id: string, at: { x: number; y: number }) {
	for (const p of pages) {
		expect(await placeOf(p, id)).toEqual(at)
		await expectDrawnAsDocument(p)
	}
}

test(`${SKIPS} › Undo skips a move of a shape another participant moved since`, async ({
	page,
}) => {
	const { other, hand } = await pair(page, notes())
	await dragShapeBy(page, 'P', { x: 200, y: 0 })
	await hand(page)
	await dragShapeBy(other, 'P', { x: 0, y: 400 })
	await hand(other)
	const moved = await placeOf(other, 'P')
	expect(moved).toEqual({ x: 500, y: 700 })
	const before = (await patches(page)).length
	await undo(page)
	await hand(page)
	await expectBothAt([page, other], 'P', moved)
	expect(await patches(page)).toHaveLength(before)
	expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
})

test(`${SKIPS} › The same undo goes on below a skipped step`, async ({ page }) => {
	const { other, hand } = await pair(page, notes())
	await make(page, BASE_TILE_KIND, { x: 1200, y: 300 })
	await hand(page)
	await dragShapeBy(page, 'P', { x: 200, y: 0 })
	await hand(page)
	await dragShapeBy(other, 'P', { x: 0, y: 400 })
	await hand(other)
	const moved = await placeOf(other, 'P')
	await undo(page)
	await hand(page)
	for (const p of [page, other]) {
		expect((await readShapes(p)).map((s) => s.kind)).toEqual(['postIt'])
	}
	await expectBothAt([page, other], 'P', moved)
	await redo(page)
	await hand(page)
	for (const p of [page, other]) {
		expect((await readShapes(p)).map((s) => s.kind).sort()).toEqual([BASE_TILE_KIND, 'postIt'])
		await expectDrawnAsDocument(p)
	}
})

test(`${SKIPS} › A step over several shapes is skipped whole`, async ({ page }) => {
	const { other, hand } = await pair(page, notes(true))
	await click(page, { x: 400, y: 400 })
	await click(page, { x: 400, y: 800 }, { shift: true })
	await dragShapeBy(page, 'P', { x: 300, y: 0 })
	await hand(page)
	const mine = await placeOf(page, 'P')
	expect(mine).toEqual({ x: 600, y: 300 })
	expect(await placeOf(page, 'Q')).toEqual({ x: 600, y: 700 })
	await dragShapeBy(other, 'Q', { x: 0, y: 400 })
	await hand(other)
	const theirs = await placeOf(other, 'Q')
	await undo(page)
	await hand(page)
	await expectBothAt([page, other], 'P', mine)
	await expectBothAt([page, other], 'Q', theirs)
})

test(`${SKIPS} › A change of another shape does not skip the step`, async ({ page }) => {
	const { other, hand } = await pair(page, notes(true))
	await dragShapeBy(page, 'P', { x: 300, y: 0 })
	await hand(page)
	await dragShapeBy(other, 'Q', { x: 0, y: 400 })
	await hand(other)
	const theirs = await placeOf(other, 'Q')
	await undo(page)
	await hand(page)
	await expectBothAt([page, other], 'P', { x: 300, y: 300 })
	await expectBothAt([page, other], 'Q', theirs)
})

test(`${SKIPS} › Redo skips a step another participant changed since`, async ({ page }) => {
	const { other, hand } = await pair(page, notes())
	await dragShapeBy(page, 'P', { x: 200, y: 0 })
	await hand(page)
	await undo(page)
	await hand(page)
	expect(await placeOf(other, 'P')).toEqual({ x: 300, y: 300 })
	await dragShapeBy(other, 'P', { x: 0, y: 400 })
	await hand(other)
	const moved = await placeOf(other, 'P')
	await redo(page)
	await hand(page)
	await expectBothAt([page, other], 'P', moved)
	expect((await readHistory(page)).redo).toBe(0)
})

/** Goes to the page named `name` with the page list, then closes the list. */
async function goToPage(page: Page, name: string): Promise<void> {
	await openPageList(page)
	await pageRow(page, name).click()
	await page.keyboard.press('Escape')
	await expect(pageListMenu(page)).toBeHidden()
}

/** Creates a Post-it from the palette at a document point and closes its text. */
async function makeNote(page: Page, at: { x: number; y: number }): Promise<string> {
	const id = await make(page, 'postIt', at)
	await pressEscape(page)
	return id
}

test(`${SKIPS} › A step on a page another participant deleted is skipped`, async ({ page }) => {
	const { other, hand } = await pair(page, { ...pagesNamed(['Page 1', 'Page 2']), settings: FREE })
	await goToPage(page, 'Page 2')
	await makeNote(page, { x: 600, y: 400 })
	await hand(page)
	await pageAction(other, 'Page 2', 'delete')
	await other
		.getByRole('dialog', { name: 'Delete page' })
		.getByRole('button', { name: 'Delete' })
		.click()
	await expect.poll(() => pageNames(other)).toEqual(['Page 1'])
	await hand(other)
	expect(await pageNames(page)).toEqual(['Page 1'])
	const before = (await patches(page)).length
	await undo(page)
	await hand(page)
	for (const p of [page, other]) expect(await pageNames(p)).toEqual(['Page 1'])
	expect(await patches(page)).toHaveLength(before)
	expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
})

test(`${SKIPS} › Undoing a page creation is skipped when another participant drew on it`, async ({
	page,
}) => {
	const { other, hand } = await pair(page, { nextId: 100, settings: FREE, shapes: [] })
	await openPageList(page)
	await pageCreateRow(page).click()
	await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
	await page.keyboard.press('Escape')
	await hand(page)
	const created = (await pageIds(other))[1] ?? ''
	await goToPage(other, 'Page 2')
	const note = await makeNote(other, { x: 600, y: 400 })
	await hand(other)
	await undo(page)
	await hand(page)
	for (const p of [page, other]) {
		expect(await pageNames(p)).toEqual(['Page 1', 'Page 2'])
		expect((await pageShapes(p, created)).map((s) => s.id)).toEqual([note])
	}
})

/** Renames the page `name` from its menu of actions. */
async function renameFromMenu(page: Page, name: string, to: string): Promise<void> {
	await pageAction(page, name, 'rename')
	await page.keyboard.type(to)
	await page.keyboard.press('Enter')
	await expect.poll(() => pageNames(page)).toContain(to)
}

/** Closes the page list when it is open. */
async function closePageList(page: Page): Promise<void> {
	if (await pageListMenu(page).isVisible()) await page.keyboard.press('Escape')
	await expect(pageListMenu(page)).toBeHidden()
}

test(`${SKIPS} › A rename of a page another participant renamed since is skipped`, async ({
	page,
}) => {
	const { other, hand } = await pair(page, { ...pagesNamed(['Page 1', 'Page 2']), settings: FREE })
	await renameFromMenu(page, 'Page 2', 'Plan')
	await pageCreateRow(page).click()
	await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Plan', 'Page 3'])
	await closePageList(page)
	await hand(page)
	await renameFromMenu(other, 'Plan', 'Ideas')
	await renameFromMenu(other, 'Page 3', 'Notes')
	await closePageList(other)
	await hand(other)
	await undo(page)
	await undo(page)
	await hand(page)
	for (const p of [page, other]) expect(await pageNames(p)).toEqual(['Page 1', 'Ideas', 'Notes'])
	expect((await readHistory(page)).undo).toBe(0)
})

test(`${SKIPS} › A move or a background of a page another participant changed since is skipped`, async ({
	page,
}) => {
	const { other, hand } = await pair(page, {
		...pagesNamed(['Page 1', 'Page 2', 'Page 3']),
		settings: FREE,
	})
	await pageAction(page, 'Page 3', 'moveUp')
	await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 3', 'Page 2'])
	await closePageList(page)
	await chooseBackground(page, 'Page 1', 'Light red')
	await closePageList(page)
	await hand(page)
	await pageAction(other, 'Page 3', 'moveUp')
	await expect.poll(() => pageNames(other)).toEqual(['Page 3', 'Page 1', 'Page 2'])
	await closePageList(other)
	await chooseBackground(other, 'Page 1', 'Light blue')
	await closePageList(other)
	await hand(other)
	const theirs = (await pageBackgrounds(other)).p1
	expect(theirs).toEqual((await pageBackgrounds(page)).p1)
	await undo(page)
	await undo(page)
	await hand(page)
	for (const p of [page, other]) {
		expect(await pageNames(p)).toEqual(['Page 3', 'Page 1', 'Page 2'])
		expect((await pageBackgrounds(p)).p1).toEqual(theirs)
	}
	expect((await readHistory(page)).undo).toBe(0)
})

test(`${SKIPS} › A reorder of the slides another participant changed since is skipped`, async ({
	page,
}) => {
	const abc = twoFrames()
	abc.shapes.push(frame({ id: 'C', x: 1100, y: 100, w: 320, h: 180, name: 'C' }))
	const { other, hand } = await pair(page, abc)
	await openPanel(page)
	await slideButton(page, 'A', 'down').click()
	await expect.poll(() => sequenceNames(page)).toEqual(['B', 'A', 'C'])
	await hand(page)
	await openPanel(other)
	await slideButton(other, 'C', 'up').click()
	await expect.poll(() => sequenceNames(other)).toEqual(['B', 'C', 'A'])
	await hand(other)
	await undo(page)
	await hand(page)
	for (const p of [page, other]) expect(await sequenceNames(p)).toEqual(['B', 'C', 'A'])
})

test(`${KEEPS} › Undo of a frame creation overtaken by a remote reorder keeps the remote order`, async ({
	page,
}) => {
	const { other, hand } = await pair(page, twoFrames())
	await armTool(page, 'frame')
	await click(page, { x: 300, y: 600 })
	await hand(page)
	await openPanel(other)
	await slideButton(other, 'B', 'up').click()
	await expect.poll(() => sequenceNames(other)).toEqual(['B', 'A', 'Frame 1'])
	await hand(other)
	await undo(page)
	await hand(page)
	for (const p of [page, other]) {
		expect(await sequenceNames(p)).toEqual(['B', 'A'])
		expect(await frameNames(p)).toEqual(['A', 'B'])
	}
})
