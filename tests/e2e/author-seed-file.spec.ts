import { expect, test } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import {
	BASE_TILE_KIND,
	base,
	buildTtufxV2,
	make,
	openEditor,
	openFile,
	readDocument,
	readShape,
	redo,
	saveFile,
	undo,
} from './helpers'

/**
 * Spec `document-file`, requirement "Ids of an older file are kept" (change `author-scoped-ids`):
 * the ids of a file written before the change open, save and open again unchanged; a shape made
 * after opening takes the seed of the window's session, which the window opened by Open gets like
 * any page (under the test hook, from the `authorSeed` parameter of its address).
 */

const R = 'Ids of an older file are kept'

/** Every id of a document: shapes and groups of every page, and the pages. */
function everyId(doc: Awaited<ReturnType<typeof readDocument>>): string[] {
	const parked = (doc.pages ?? []).flatMap((p) => [
		...(p.shapes ?? []).map((s) => s.id),
		...(p.groups ?? []).map((g) => g.id),
	])
	return [
		...doc.shapes.map((s) => s.id),
		...(doc.groups ?? []).map((g) => g.id),
		...parked,
		...(doc.pages ?? []).map((p) => p.id),
	].sort()
}

test(`${R} › An older file opens with its ids`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	const file = buildTtufxV2(
		[
			{
				id: 'page-3',
				name: 'Plan',
				shapes: [
					{ ...base('base-1', 100, 100), group: 'group-2', text: 'Acme' },
					{ ...base('base-4', 600, 100), group: 'group-2' },
				],
				groups: [{ id: 'group-2' }],
			},
		],
		{ nextId: 5 },
	)
	const opened = await openFile(page, file)
	const doc = await readDocument(opened)
	expect(everyId(doc)).toEqual(['base-1', 'base-4', 'group-2', 'page-3'])
	expect(await readShape(opened, 'base-1')).toMatchObject({ kind: 'base', group: 'group-2' })
	expect(doc.nextId).toBe(5)
})

test(`${R} › A new shape in an older file takes the seed`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	const file = buildTtufxV2(
		[{ id: 'page-0', name: 'Page 1', shapes: [base('base-1', 100, 100)] }],
		{ nextId: 5 },
	)
	const opened = await openFile(page, file)
	const before = await readShape(opened, 'base-1')
	const id = await make(opened, BASE_TILE_KIND, { x: 900, y: 500 })
	expect(id).toBe(`${BASE_TILE_KIND}-ab-5`)
	expect(await readShape(opened, 'base-1')).toEqual(before)
	await undo(opened)
	await redo(opened)
	expect((await readDocument(opened)).shapes.map((s) => s.id)).toEqual(['base-1', id])
})

test(`${R} › Both forms survive a save and an open`, async ({ page }) => {
	await openEditor(page, '&authorSeed=cd')
	const file = buildTtufxV2(
		[
			{
				id: 'page-0',
				name: 'Page 1',
				shapes: [base('base-1', 100, 100), base('base-ab-5', 600, 100)],
			},
		],
		{ nextId: 6 },
	)
	const opened = await openFile(page, file)
	const saved = await saveFile(opened)
	const entries = unzipSync(saved.bytes)
	for (const name of ['manifest.json', 'document.json']) {
		const text = strFromU8(entries[name] ?? new Uint8Array())
		expect(text).not.toMatch(/seed/i)
		expect(text).not.toContain('-cd-')
	}
	const reopened = await openFile(page, saved.bytes)
	const doc = await readDocument(reopened)
	expect(doc.shapes.map((s) => s.id)).toEqual(['base-1', 'base-ab-5'])
	expect(doc.nextId).toBe(6)
})
