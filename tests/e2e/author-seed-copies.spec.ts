import { expect, type Page, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	base,
	click,
	copiedText,
	copyShortcut,
	duplicateShortcut,
	openEditor,
	pageAction,
	pageGroups,
	pageIds,
	pageShapes,
	pasteShortcut,
	postIt,
	readDocument,
	redo,
	seed,
	selectedIds,
	undo,
	watchClipboard,
} from './helpers'

/**
 * Spec `clipboard`, requirement "Copies take ids of the author seed", and spec `pages`, "A
 * duplicated page takes ids of the author seed" (change `author-scoped-ids`). The originals are a
 * group of two Post-its, so that the ids of both the shapes and the group of the copy are checked.
 */

const COPIES = 'Copies take ids of the author seed'

function inGroup(shape: Shape, id: string): Shape {
	return { ...shape, group: id }
}

/** `postIt-0` and `postIt-1` in the group `group-2`, the counter at 3. */
const GROUPED: Document = {
	shapes: [
		inGroup(postIt('postIt-0', 300, 200), 'group-2'),
		inGroup(postIt('postIt-1', 600, 200), 'group-2'),
	],
	groups: [{ id: 'group-2' }],
	nextId: 3,
} as Document

/** The shape ids and the group ids of the current page. */
async function idsOf(page: Page): Promise<{ shapes: string[]; groups: string[] }> {
	const doc = await readDocument(page)
	return { shapes: doc.shapes.map((s) => s.id), groups: (doc.groups ?? []).map((g) => g.id) }
}

/** What a gesture added, against the ids before it. */
function addedSince(
	before: { shapes: string[]; groups: string[] },
	now: { shapes: string[]; groups: string[] },
) {
	return {
		shapes: now.shapes.filter((id) => !before.shapes.includes(id)),
		groups: now.groups.filter((id) => !before.groups.includes(id)),
	}
}

function expectSeeded(added: { shapes: string[]; groups: string[] }, seedOf: string): void {
	expect(added.shapes).toHaveLength(2)
	for (const id of added.shapes) expect(id).toMatch(new RegExp(`^postIt-${seedOf}-\\d+$`))
	expect(added.groups).toHaveLength(1)
	expect(added.groups[0]).toMatch(new RegExp(`^group-${seedOf}-\\d+$`))
}

/** Undo then redo give back the same ids. */
async function undoRedoKeeps(page: Page, expected: { shapes: string[]; groups: string[] }) {
	await undo(page)
	await redo(page)
	expect(await idsOf(page)).toEqual(expected)
}

test(`${COPIES} › A duplicate carries the author seed`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	await seed(page, GROUPED)
	await click(page, { x: 400, y: 300 })
	expect((await selectedIds(page)).sort()).toEqual(['postIt-0', 'postIt-1'])
	const before = await idsOf(page)
	await duplicateShortcut(page)
	const after = await idsOf(page)
	expectSeeded(addedSince(before, after), 'ab')
	await undoRedoKeeps(page, after)
})

test(`${COPIES} › A paste from another session takes this session's seed`, async ({ context }) => {
	const from = await context.newPage()
	await openEditor(from, '&authorSeed=cd')
	await seed(from, GROUPED)
	await watchClipboard(from)
	await click(from, { x: 400, y: 300 })
	await copyShortcut(from)
	expect(await copiedText(from)).not.toBeNull()
	const to = await context.newPage()
	await openEditor(to, '&authorSeed=ab')
	await seed(to, GROUPED)
	const before = await idsOf(to)
	await pasteShortcut(to)
	await expect.poll(async () => (await idsOf(to)).shapes.length).toBe(4)
	const after = await idsOf(to)
	expectSeeded(addedSince(before, after), 'ab')
	await undoRedoKeeps(to, after)
})

test('A duplicated page takes ids of the author seed › A duplicated page carries the author seed', async ({
	page,
}) => {
	await openEditor(page, '&authorSeed=ab')
	await seed(page, {
		shapes: [
			inGroup(base('base-1', 100, 100), 'group-2'),
			inGroup(postIt('postIt-3', 600, 100), 'group-2'),
		],
		groups: [{ id: 'group-2' }],
		nextId: 4,
	} as Document)
	await pageAction(page, 'Page 1', 'duplicate')
	const pages = await pageIds(page)
	expect(pages).toHaveLength(2)
	const copy = pages[1] ?? ''
	expect(copy).toMatch(/^page-ab-\d+$/)
	const shapes = (await pageShapes(page, copy)).map((s) => s.id)
	expect(shapes).toHaveLength(2)
	expect(shapes[0]).toMatch(/^base-ab-\d+$/)
	expect(shapes[1]).toMatch(/^postIt-ab-\d+$/)
	const groups = (await pageGroups(page, copy)).map((g) => g.id)
	expect(groups).toHaveLength(1)
	expect(groups[0]).toMatch(/^group-ab-\d+$/)
	await undo(page)
	await redo(page)
	expect(await pageIds(page)).toEqual(pages)
	expect((await pageShapes(page, copy)).map((s) => s.id)).toEqual(shapes)
	expect((await pageGroups(page, copy)).map((g) => g.id)).toEqual(groups)
})
