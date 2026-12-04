/**
 * The guest and reader links of an online board on the page (change `guest-links`, design D2,
 * D7): the only module of the page that calls the `/board/<name>/links` routes of the server, on
 * the page's own origin, with the CSRF token of the owner's session. It takes `fetch` as a
 * parameter, so that tests drive it without a server.
 */

import type { Fetcher } from './auth'

/** The kind of a link: a guest edits, a reader only views. */
export type LinkKind = 'guest' | 'reader'

/** A link: its token and the ids of the pages it shares. */
export interface ShareLink {
	token: string
	pages: string[]
}

/** The two links of a board, `null` for one not made yet. */
export interface BoardLinks {
	guest: ShareLink | null
	reader: ShareLink | null
}

/** The address of the links of `board`. */
function linksAddress(board: string): string {
	return `/board/${encodeURIComponent(board)}/links`
}

/** A request of the link routes with the CSRF token of the session; the JSON answer, or `null`. */
async function call<T>(
	fetcher: Fetcher,
	address: string,
	csrf: string,
	method: 'GET' | 'PUT' | 'POST',
	body?: unknown,
): Promise<T | null> {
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
		if (!answer.ok) return null
		return (await answer.json()) as T
	} catch {
		return null
	}
}

/** True when `value` is a link of the server's answer. */
function isLink(value: unknown): value is ShareLink {
	const link = value as Partial<ShareLink> | null
	return (
		typeof link === 'object' &&
		link !== null &&
		typeof link.token === 'string' &&
		Array.isArray(link.pages)
	)
}

/** The links of board `board`, or `null` when the server refused or failed. */
export async function readLinks(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<BoardLinks | null> {
	const body = await call<{ guest?: unknown; reader?: unknown }>(
		fetcher,
		linksAddress(board),
		csrf,
		'GET',
	)
	if (body === null) return null
	return {
		guest: isLink(body.guest) ? body.guest : null,
		reader: isLink(body.reader) ? body.reader : null,
	}
}

/** Sets the pages of the link `kind` of `board`, made when needed: the link, or `null`. */
export async function setLink(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	kind: LinkKind,
	pages: string[],
): Promise<ShareLink | null> {
	const body = await call<unknown>(fetcher, `${linksAddress(board)}/${kind}`, csrf, 'PUT', {
		pages,
	})
	return isLink(body) ? body : null
}

/** Draws a new token for the link `kind` of `board`: the link, or `null`. */
export async function newLink(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	kind: LinkKind,
): Promise<ShareLink | null> {
	const body = await call<unknown>(fetcher, `${linksAddress(board)}/${kind}/new`, csrf, 'POST')
	return isLink(body) ? body : null
}
