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

/** The address of the owners of `board`. */
function ownersAddress(board: string): string {
	return `/board/${encodeURIComponent(board)}/owners`
}

/** True when `value` is an owner of the server's answer. */
function isOwner(value: unknown): value is BoardOwner {
	const owner = value as Partial<BoardOwner> | null
	return (
		typeof owner === 'object' &&
		owner !== null &&
		typeof owner.id === 'number' &&
		(typeof owner.name === 'string' || owner.name === null) &&
		typeof owner.creator === 'boolean' &&
		typeof owner.you === 'boolean'
	)
}

/** A request of the owner routes with the CSRF token of the session: the list, or the code of
 * the refusal (`unavailable` when the server cannot be reached or answers something else). */
async function call(
	fetcher: Fetcher,
	address: string,
	csrf: string,
	method: 'GET' | 'POST' | 'DELETE',
	body?: unknown,
): Promise<OwnersAnswer> {
	try {
		const headers: Record<string, string> = { 'X-CSRF-Token': csrf }
		if (body !== undefined) headers['Content-Type'] = 'application/json'
		const answer = await fetcher(address, {
			method,
			credentials: 'same-origin',
			cache: 'no-store',
			headers,
			body: body === undefined ? undefined : JSON.stringify(body),
		})
		const json = (await answer.json().catch(() => null)) as {
			owners?: unknown
			code?: unknown
		} | null
		if (!answer.ok) {
			return { refused: typeof json?.code === 'string' ? json.code : 'unavailable' }
		}
		const owners = json?.owners
		if (!Array.isArray(owners) || !owners.every(isOwner)) return { refused: 'unavailable' }
		return { owners }
	} catch {
		return { refused: 'unavailable' }
	}
}

/** The owners of board `board`. */
export function readOwners(fetcher: Fetcher, csrf: string, board: string): Promise<OwnersAnswer> {
	return call(fetcher, ownersAddress(board), csrf, 'GET')
}

/** Adds the owner of the address `email` to board `board`. */
export function addOwner(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	email: string,
): Promise<OwnersAnswer> {
	return call(fetcher, ownersAddress(board), csrf, 'POST', { email })
}

/** Removes the owner `id` from board `board`. */
export function removeOwner(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	id: number,
): Promise<OwnersAnswer> {
	return call(fetcher, `${ownersAddress(board)}/${id}`, csrf, 'DELETE')
}
