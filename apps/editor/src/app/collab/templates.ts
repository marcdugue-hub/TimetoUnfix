/**
 * The personal templates on the page (change `personal-page-templates`, design D11): the only
 * module of the page that names `/templates`. It takes `fetch` as a parameter, like
 * `documents.ts`, so that tests drive it without a server.
 */

import type { Fetcher } from './auth'
import { call, isRefused, type Refused, UNAVAILABLE } from './documents'

/** A personal template of the listing. */
export interface PersonalTemplate {
	id: string
	title: string
	page: string
	elements: number
	images: number
	sha256: string
	updated: number
}

/** The address of the list of templates, and of a new one. */
const TEMPLATES = '/templates'
/** The address of a new template made from a file. */
const IMPORT = '/templates/import'

/** The address of the route `rest` of the template `id`. */
function templateAddress(id: string, rest = ''): string {
	return `${TEMPLATES}/${encodeURIComponent(id)}${rest}`
}

function isTemplate(value: unknown): value is PersonalTemplate {
	const entry = value as Record<string, unknown> | null
	return (
		typeof entry === 'object' &&
		entry !== null &&
		typeof entry.id === 'string' &&
		typeof entry.title === 'string' &&
		typeof entry.page === 'string' &&
		typeof entry.elements === 'number' &&
		typeof entry.images === 'number' &&
		typeof entry.sha256 === 'string' &&
		typeof entry.updated === 'number'
	)
}

/** An id answered by the server, or the refusal. */
function withId(answer: Record<string, unknown> | Refused): { id: string } | Refused {
	if (isRefused(answer)) return answer
	return typeof answer.id === 'string' ? { id: answer.id } : UNAVAILABLE
}

/** An empty answer, or the refusal. */
function done(answer: Record<string, unknown> | Refused): { done: true } | Refused {
	if (isRefused(answer)) return answer
	return answer.done === true ? { done: true } : UNAVAILABLE
}

/** The templates of the signed-in owner, the most recently changed first. */
export async function readTemplates(
	fetcher: Fetcher,
	csrf: string,
): Promise<{ templates: PersonalTemplate[] } | Refused> {
	const answer = await call(fetcher, TEMPLATES, csrf, 'GET')
	if (isRefused(answer)) return answer
	const { templates } = answer
	return Array.isArray(templates) && templates.every(isTemplate) ? { templates } : UNAVAILABLE
}

/** Creates an empty template of the signed-in owner: its id. */
export async function createTemplate(
	fetcher: Fetcher,
	csrf: string,
): Promise<{ id: string } | Refused> {
	return withId(await call(fetcher, TEMPLATES, csrf, 'POST'))
}

/** Makes a template of the signed-in owner from the `.ttufx` file `bytes`: its id. */
export async function importTemplate(
	fetcher: Fetcher,
	csrf: string,
	bytes: Uint8Array,
): Promise<{ id: string } | Refused> {
	return withId(await call(fetcher, IMPORT, csrf, 'POST', bytes))
}

/** The bytes of the file of the template `id`. */
export async function readTemplate(
	fetcher: Fetcher,
	csrf: string,
	id: string,
): Promise<{ bytes: Uint8Array } | Refused> {
	try {
		const answer = await fetcher(templateAddress(id), {
			method: 'GET',
			credentials: 'same-origin',
			cache: 'no-store',
			headers: { 'X-CSRF-Token': csrf },
		})
		if (answer.ok) return { bytes: new Uint8Array(await answer.arrayBuffer()) }
		const record = (await answer.json().catch(() => null)) as Record<string, unknown> | null
		return {
			refused: typeof record?.code === 'string' ? record.code : 'unavailable',
		}
	} catch {
		return UNAVAILABLE
	}
}

/** Replaces the file of the template `id` with `bytes`; its title is kept. */
export async function saveTemplate(
	fetcher: Fetcher,
	csrf: string,
	id: string,
	bytes: Uint8Array,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, templateAddress(id), csrf, 'PUT', bytes))
}

/** Sets the title of the template `id`. */
export async function renameTemplate(
	fetcher: Fetcher,
	csrf: string,
	id: string,
	title: string,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, templateAddress(id, '/title'), csrf, 'PUT', { title }))
}

/** Makes a copy of the template `id` titled `title`: the id of the copy. */
export async function duplicateTemplate(
	fetcher: Fetcher,
	csrf: string,
	id: string,
	title: string,
): Promise<{ id: string } | Refused> {
	return withId(await call(fetcher, templateAddress(id, '/duplicate'), csrf, 'POST', { title }))
}

/** Removes the template `id` for good. */
export async function deleteTemplate(
	fetcher: Fetcher,
	csrf: string,
	id: string,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, templateAddress(id), csrf, 'DELETE'))
}
