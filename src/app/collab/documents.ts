/**
 * The documents page on the page (change `documents-page`, design D8): the only module of the page
 * that names `/documents` and the board routes of design D2, on the page's own origin, with the
 * CSRF token of the owner's session. It takes `fetch` as a parameter, so that tests drive it
 * without a server.
 */

import type { Fetcher } from './auth'

/** A board of "My boards" or "Shared with me": its name, title and last change (ms). */
export interface BoardEntry {
	name: string
	title: string
	updated: number
}

/** A board of the trash: its name, title and the time it was deleted (ms). */
export interface TrashEntry {
	name: string
	title: string
	deleted: number
}

/** The boards of the signed-in owner. */
export interface DocumentsList {
	mine: BoardEntry[]
	shared: BoardEntry[]
	trash: TrashEntry[]
}

/** A page of a board, for the Share dialog. */
export interface BoardPage {
	id: string
	name: string
}

/** The code of the server's refusal (`unavailable` when it cannot be reached). */
export interface Refused {
	refused: string
}

const STUB: Refused = { refused: 'not-implemented' }

/** The boards of the signed-in owner. */
export async function readDocuments(
	_fetcher: Fetcher,
	_csrf: string,
): Promise<DocumentsList | Refused> {
	return STUB
}

/** Creates a board of the signed-in owner: its name. */
export async function createBoard(
	_fetcher: Fetcher,
	_csrf: string,
): Promise<{ name: string } | Refused> {
	return STUB
}

/** Sets the title of `board`. */
export async function renameBoard(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_title: string,
): Promise<{ title: string } | Refused> {
	return STUB
}

/** Makes a copy of `board` titled `title`: the name of the copy. */
export async function duplicateBoard(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_title: string,
): Promise<{ name: string } | Refused> {
	return STUB
}

/** Puts `board` in the trash. */
export async function deleteBoard(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
): Promise<{ done: true } | Refused> {
	return STUB
}

/** Takes `board` out of the trash. */
export async function restoreBoard(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
): Promise<{ done: true } | Refused> {
	return STUB
}

/** Removes `board` of the trash for good. */
export async function deleteForever(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
): Promise<{ done: true } | Refused> {
	return STUB
}

/** The pages of `board`, in their order. */
export async function readPages(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
): Promise<{ pages: BoardPage[] } | Refused> {
	return STUB
}

/** The address of the documents page. */
export function documentsAddress(): string {
	return ''
}

/** True when `location` is the address of the documents page. */
export function isDocumentsAddress(_location: { pathname: string }): boolean {
	return false
}
