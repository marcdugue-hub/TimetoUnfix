import type { Page } from '@playwright/test'
import type { Document, Group, Shape } from '../../src/core-pkg/board'
import { readDocument } from './editor'

/**
 * The pages of a document through the test hook (change `pages-model`): the controls belong to
 * `pages-ui`, so the six page operations are driven by the hook; every other gesture of a test is
 * real.
 */
export interface PageList {
	pages: { id: string; name: string }[]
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
