import type { Page } from '@playwright/test'
import type { Document, Patch } from '../../../apps/editor/src/core-pkg/board'

/** The patches the page's session produced since its last seed (change `shape-patches`, D8). */
export async function patches(page: Page): Promise<Patch[]> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.patches()
	})
}

/** Applies a remote patch numbered `seq` through the test hook. */
export async function applyPatch(page: Page, patch: Patch, seq: number): Promise<void> {
	await page.evaluate(
		({ p, n }) => {
			const hook = window.__e2e
			if (!hook) throw new Error('hook not ready')
			hook.applyPatch(p, n)
		},
		{ p: patch, n: seq },
	)
}

/**
 * Two pages of the app on one board: each hands the patches it made since the last hand-off to the
 * other, numbered in one sequence, as a server would relay them (changes `shape-patches`,
 * `author-undo`).
 */
export function relay(a: Page, b: Page) {
	const handed = new Map<Page, number>([
		[a, 0],
		[b, 0],
	])
	let seq = 0
	return async (from: Page): Promise<void> => {
		const to = from === a ? b : a
		const all = await patches(from)
		for (const patch of all.slice(handed.get(from) ?? 0)) {
			seq += 1
			await applyPatch(to, patch, seq)
		}
		handed.set(from, all.length)
	}
}

/**
 * The content of a document (design D8), as the native round trip folds it: the pages in order
 * with their names, backgrounds, shapes in paint order and groups, the working lists of the current
 * page folded into its entry; the slides, the document colours, the settings, the description and
 * the language. The counter of ids, the current page, the Export choices and the assets are not
 * content; the title and the author live outside the document JSON and are compared natively.
 */
export function content(doc: Document) {
	const current = doc.currentPage ?? 0
	const pages = (doc.pages ?? [{ id: 'page-0', name: 'Page 1', shapes: [] }]).map((p, i) =>
		i === current
			? { ...p, shapes: doc.shapes, groups: doc.groups ?? [] }
			: { ...p, groups: p.groups ?? [] },
	)
	return {
		pages,
		slides: doc.presentation ?? [],
		colors: doc.documentColors ?? [],
		settings: doc.settings,
		description: doc.description ?? null,
		language: doc.language ?? null,
	}
}
