/**
 * The versions of a board on the page (change `document-versions`, design D9): the only module of
 * the page that names `/versions`. It takes `fetch` as a parameter, like `documents.ts`, so that
 * tests drive it without a server.
 */

import type { Fetcher } from './auth'
import type { Refused } from './documents'

/** A version of a board: its id, the time of the state it holds (ms) and its kind. */
export interface VersionEntry {
	id: number
	time: number
	kind: 'daily' | 'before-restore'
}

/** The versions of `board`, newest first. */
export async function readVersions(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
): Promise<{ versions: VersionEntry[] } | Refused> {
	throw new Error('not implemented')
}

/** Restores version `id` of `board`: `null` once done, or the code of the refusal. */
export async function restoreVersion(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_id: number,
): Promise<string | null> {
	throw new Error('not implemented')
}
