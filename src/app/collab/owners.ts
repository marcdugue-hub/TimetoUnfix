/**
 * The owners of an online board on the page (change `co-owners`, design D3): the only module of
 * the page that calls the `/board/<name>/owners` routes of the server, on the page's own origin,
 * with the CSRF token of the owner's session. It takes `fetch` as a parameter, so that tests drive
 * it without a server.
 */

import type { Fetcher } from './auth'

/** An owner of the list of a board, as the server gives it. */
export interface BoardOwner {
	id: number
	/** `null` for an owner that never signed in. */
	name: string | null
	creator: boolean
	you: boolean
}

/** The list of the owners after a call, or the code of the server's refusal. */
export type OwnersAnswer = { owners: BoardOwner[] } | { refused: string }

/** The owners of board `board`. */
export async function readOwners(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
): Promise<OwnersAnswer> {
	return { refused: 'not implemented' }
}

/** Adds the owner of the address `email` to board `board`. */
export async function addOwner(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_email: string,
): Promise<OwnersAnswer> {
	return { refused: 'not implemented' }
}

/** Removes the owner `id` from board `board`. */
export async function removeOwner(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_id: number,
): Promise<OwnersAnswer> {
	return { refused: 'not implemented' }
}
