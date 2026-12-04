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

/** The links of board `board`, or `null` when the server refused or failed. */
export async function readLinks(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
): Promise<BoardLinks | null> {
	return null
}

/** Sets the pages of the link `kind` of `board`, made when needed: the link, or `null`. */
export async function setLink(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_kind: LinkKind,
	_pages: string[],
): Promise<ShareLink | null> {
	return null
}

/** Draws a new token for the link `kind` of `board`: the link, or `null`. */
export async function newLink(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_kind: LinkKind,
): Promise<ShareLink | null> {
	return null
}
