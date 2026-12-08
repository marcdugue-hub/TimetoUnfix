/**
 * The versions of a board on the page (change `document-versions`, design D9): the only module of
 * the page that names `/versions`. It takes `fetch` as a parameter, like `documents.ts`, so that
 * tests drive it without a server.
 */

import type { Fetcher } from './auth'
import { boardAddress, call, isRefused, type Refused, UNAVAILABLE } from './documents'

/** A version of a board: its id, the time of the state it holds (ms) and its kind. */
export interface VersionEntry {
	id: number
	time: number
	kind: 'daily' | 'before-restore' | 'manual'
}

function isVersion(value: unknown): value is VersionEntry {
	const entry = value as Record<string, unknown> | null
	return (
		typeof entry === 'object' &&
		entry !== null &&
		typeof entry.id === 'number' &&
		typeof entry.time === 'number' &&
		(entry.kind === 'daily' || entry.kind === 'before-restore' || entry.kind === 'manual')
	)
}

/** The versions of `board`, newest first. */
export async function readVersions(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<{ versions: VersionEntry[] } | Refused> {
	const answer = await call(fetcher, boardAddress(board, '/versions'), csrf, 'GET')
	if (isRefused(answer)) return answer
	const { versions } = answer
	return Array.isArray(versions) && versions.every(isVersion) ? { versions } : UNAVAILABLE
}

/** Restores version `id` of `board`: `null` once done, or the code of the refusal. */
export async function restoreVersion(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	id: number,
): Promise<string | null> {
	const answer = await call(fetcher, boardAddress(board, `/versions/${id}/restore`), csrf, 'POST')
	return isRefused(answer) ? answer.refused : null
}

/** Creates a version of `board` by hand (change `manual-version`, design D6): `null` once done, or
 * the code of the refusal. */
export async function createVersion(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<string | null> {
	const answer = await call(fetcher, boardAddress(board, '/versions'), csrf, 'POST')
	return isRefused(answer) ? answer.refused : null
}
