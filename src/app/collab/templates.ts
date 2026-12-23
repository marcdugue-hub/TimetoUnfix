/**
 * The personal templates on the page (change `personal-page-templates`, design D11): the only
 * module of the page that names the template routes. It takes `fetch` as a parameter, like
 * `documents.ts`, so that tests drive it without a server.
 */

import type { Fetcher } from './auth'
import type { Refused } from './documents'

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

export async function readTemplates(
	_fetcher: Fetcher,
	_csrf: string,
): Promise<{ templates: PersonalTemplate[] } | Refused> {
	throw new Error('not implemented')
}

export async function createTemplate(
	_fetcher: Fetcher,
	_csrf: string,
): Promise<{ id: string } | Refused> {
	throw new Error('not implemented')
}

export async function importTemplate(
	_fetcher: Fetcher,
	_csrf: string,
	_bytes: Uint8Array,
): Promise<{ id: string } | Refused> {
	throw new Error('not implemented')
}

export async function readTemplate(
	_fetcher: Fetcher,
	_csrf: string,
	_id: string,
): Promise<{ bytes: Uint8Array } | Refused> {
	throw new Error('not implemented')
}

export async function saveTemplate(
	_fetcher: Fetcher,
	_csrf: string,
	_id: string,
	_bytes: Uint8Array,
): Promise<{ done: true } | Refused> {
	throw new Error('not implemented')
}

export async function renameTemplate(
	_fetcher: Fetcher,
	_csrf: string,
	_id: string,
	_title: string,
): Promise<{ done: true } | Refused> {
	throw new Error('not implemented')
}

export async function duplicateTemplate(
	_fetcher: Fetcher,
	_csrf: string,
	_id: string,
	_title: string,
): Promise<{ id: string } | Refused> {
	throw new Error('not implemented')
}

export async function deleteTemplate(
	_fetcher: Fetcher,
	_csrf: string,
	_id: string,
): Promise<{ done: true } | Refused> {
	throw new Error('not implemented')
}
