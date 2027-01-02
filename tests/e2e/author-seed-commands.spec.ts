import { expect, type Page, test } from '@playwright/test'
import type { CommandOutcome } from '../../apps/editor/src/core-pkg/board'
import { openEditor, readShapes, redo, undo } from './helpers'

/**
 * Spec `agent-commands`, requirement "Commands issue ids of the author seed" (change
 * `author-scoped-ids`): the commands applied in the open app, through the test hook as an agent's
 * channel would, issue ids of the seed of the page's session.
 */

const R = 'Commands issue ids of the author seed'

async function command(page: Page, json: object): Promise<CommandOutcome> {
	return page.evaluate(async (c) => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.command(c)
	}, json)
}

/** Undo then redo give back the shapes under the same ids. */
async function undoRedoKeeps(page: Page): Promise<void> {
	const before = (await readShapes(page)).map((s) => s.id)
	await undo(page)
	await redo(page)
	expect((await readShapes(page)).map((s) => s.id)).toEqual(before)
}

test(`${R} › A command in the open app carries the author seed`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	const o = await command(page, { op: 'create', kind: 'base', label: 'Acme' })
	expect(o.ok).toBe(true)
	expect(o.created).toHaveLength(1)
	const id = o.created[0] ?? ''
	expect(id).toMatch(/^base-ab-\d+$/)
	await expect(page.locator(`[data-shape-id="${id}"]`).first()).toBeAttached()
	await undoRedoKeeps(page)
})

test(`${R} › A connector command carries the author seed`, async ({ page }) => {
	await openEditor(page, '&authorSeed=ab')
	await command(page, { op: 'create', kind: 'base', label: 'A' })
	await command(page, { op: 'create', kind: 'base', label: 'B' })
	const o = await command(page, { op: 'create', kind: 'connector', from: 'A', to: 'B' })
	expect(o.ok).toBe(true)
	expect(o.created).toHaveLength(1)
	expect(o.created[0]).toMatch(/^connector-ab-\d+$/)
	await undoRedoKeeps(page)
})
