/**
 * The catalogue of page templates of the server on the page (change `insert-page-template`, design
 * D5): the only module of the page that names `/catalogue`. It takes `fetch` as a parameter, like
 * `documents.ts` and `templates.ts`.
 */

import type { Fetcher } from './auth'
import { call, isRefused, type Refused, UNAVAILABLE } from './documents'

/** A template of the catalogue, as the server lists it. */
export interface CatalogueTemplate {
	id: string
	/** The title of its file, or `null` without one. */
	title: string | null
	/** The name of its one page. */
	page: string
	elements: number
	images: number
	sha256: string
}

/** The address of the catalogue. */
const CATALOGUE = '/catalogue'

function isEntry(value: unknown): value is CatalogueTemplate {
	const entry = value as Record<string, unknown> | null
	return (
		typeof entry === 'object' &&
		entry !== null &&
		typeof entry.id === 'string' &&
		(typeof entry.title === 'string' || entry.title === null) &&
		typeof entry.page === 'string' &&
		typeof entry.elements === 'number' &&
		typeof entry.images === 'number' &&
		typeof entry.sha256 === 'string'
	)
}

/** The catalogue of the server, in its order, and its version. */
export async function readCatalogue(
	fetcher: Fetcher,
	csrf: string,
): Promise<{ version: string; templates: CatalogueTemplate[] } | Refused> {
	const answer = await call(fetcher, CATALOGUE, csrf, 'GET')
	if (isRefused(answer)) return answer
	const { version, templates } = answer
	return typeof version === 'string' && Array.isArray(templates) && templates.every(isEntry)
		? { version, templates }
		: UNAVAILABLE
}

/** The bytes of the file of the catalogue template `id`. */
export async function readCatalogueFile(
	fetcher: Fetcher,
	csrf: string,
	id: string,
): Promise<{ bytes: Uint8Array } | Refused> {
	try {
		const answer = await fetcher(`${CATALOGUE}/${encodeURIComponent(id)}`, {
			method: 'GET',
			credentials: 'same-origin',
			cache: 'no-store',
			headers: { 'X-CSRF-Token': csrf },
		})
		if (answer.ok) return { bytes: new Uint8Array(await answer.arrayBuffer()) }
		const record = (await answer.json().catch(() => null)) as Record<string, unknown> | null
		return { refused: typeof record?.code === 'string' ? record.code : 'unavailable' }
	} catch {
		return UNAVAILABLE
	}
}
