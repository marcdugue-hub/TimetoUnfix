import { expect, type Page, test } from '@playwright/test'
import type { Patch } from '../src/core-pkg/board'
import {
	dragShapeBy,
	expectDrawnAsDocument,
	openEditor,
	postIt,
	readHistory,
	readShape,
	seed,
	undo,
} from './helpers'

/**
 * Change `shape-patches` (spec `board-core`, `undo-redo`): the patches the core gives with each
 * recorded step, read through the test hook, and remote patches handed from one page of the app to
 * another with `page.evaluate` (design D8): no server is needed.
 */

/** The patches the page's session produced since its last seed. */
async function patches(page: Page): Promise<Patch[]> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.patches()
	})
}

/** Applies a remote patch numbered `seq` through the test hook. */
async function applyPatch(page: Page, patch: Patch, seq: number): Promise<void> {
	await page.evaluate(
		({ p, n }) => {
			const hook = window.__e2e
			if (!hook) throw new Error('hook not ready')
			hook.applyPatch(p, n)
		},
		{ p: patch, n: seq },
	)
}

/** A document holding one Post-it, on a page whose session has the author seed `seed`. */
async function oneNote(page: Page, authorSeed = 'ab'): Promise<void> {
	await openEditor(page, `&authorSeed=${authorSeed}`)
	await seed(page, {
		shapes: [postIt('P', 300, 300)],
		settings: { nonOverlap: true, guides: false },
	})
}

const STEP = 'A recorded step gives a patch'

test(`${STEP} › A drag gives one patch with the shape after`, async ({ page }) => {
	await oneNote(page)
	await dragShapeBy(page, 'P', { x: 200, y: 0 })
	const moved = await readShape(page, 'P')
	expect(moved.x).toBe(500)
	const all = await patches(page)
	expect(all).toHaveLength(1)
	const [patch] = all
	expect(patch?.author).toBe('ab')
	expect(patch?.base).toBe(0)
	expect(patch?.ops).toEqual([{ op: 'put', page: 'page-0', shape: moved }])
})

const REMOTE = 'A remote patch applies without history'

test(`${REMOTE} › A remote move is drawn on the other page`, async ({ page }) => {
	const other = await page.context().newPage()
	await oneNote(page)
	await oneNote(other, 'cd')
	await dragShapeBy(page, 'P', { x: 200, y: 0 })
	const sent = await patches(page)
	expect(sent).toHaveLength(1)
	for (const [i, patch] of sent.entries()) await applyPatch(other, patch, i + 1)
	expect((await readShape(other, 'P')).x).toBe(500)
	await expectDrawnAsDocument(other)
	expect(await readHistory(other)).toEqual({ undo: 0, redo: 0 })
	await undo(other)
	expect((await readShape(other, 'P')).x).toBe(500)
	expect(await patches(other)).toEqual([])
})
