/**
 * The documents page on the page (change `documents-page`, design D8): the only module of the page
 * that names `/documents`, the board routes of design D2 and the folder routes (change
 * `board-folders`, design D6), on the page's own origin, with the
 * CSRF token of the owner's session. It takes `fetch` as a parameter, so that tests drive it
 * without a server.
 */

import type { Document } from '../../core-pkg/board'
import type { Fetcher } from './auth'

/** A board of "My boards" or "Shared with me": its name, title and last change (ms). */
export interface BoardEntry {
	name: string
	title: string
	updated: number
	/** The revision of its stored preview, or null for none (change `board-thumbnails`). */
	thumbnail?: number | null
}

/** A folder of an owner (change `board-folders`): `name` null for a default folder never named. */
export interface Folder {
	id: string
	name: string | null
	default: boolean
}

/** A board of "My boards" with the id of its folder. */
export interface MineEntry extends BoardEntry {
	folder: string
}

/** A board of "Shared with me" with its creator's folder and display name. */
export interface SharedEntry extends BoardEntry {
	folder: Folder
	creator: string
}

/** A board of the trash: its name, title and the time it was deleted (ms). */
export interface TrashEntry {
	name: string
	title: string
	deleted: number
}

/** The boards of the signed-in owner. */
export interface DocumentsList {
	folders: Folder[]
	mine: MineEntry[]
	shared: SharedEntry[]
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

/** The address of the documents page and of its list. */
const DOCUMENTS = '/documents'
/** The address of the import of a `.ttufx` file (change `online-import-export`). */
const IMPORT = '/documents/import'

/** The address of the route `rest` of `board`. */
export function boardAddress(board: string, rest = ''): string {
	return `/board/${encodeURIComponent(board)}${rest}`
}

/** A request with the CSRF token of the session: the JSON answer (`{ done: true }` for an empty
 * one), or the code of the refusal (`unavailable` when the server cannot be reached). */
export async function call(
	fetcher: Fetcher,
	address: string,
	csrf: string,
	method: 'GET' | 'POST' | 'PUT' | 'DELETE',
	body?: unknown,
): Promise<Record<string, unknown> | Refused> {
	try {
		const headers: Record<string, string> = { 'X-CSRF-Token': csrf }
		const bytes = body instanceof Uint8Array
		if (body !== undefined) {
			headers['Content-Type'] = bytes ? 'application/octet-stream' : 'application/json'
		}
		const answer = await fetcher(address, {
			method,
			credentials: 'same-origin',
			cache: 'no-store',
			headers,
			body: body === undefined ? undefined : bytes ? (body as BodyInit) : JSON.stringify(body),
		})
		const text = await answer.text().catch(() => '')
		let json: unknown = null
		try {
			json = text ? JSON.parse(text) : null
		} catch {
			json = null
		}
		const record = (typeof json === 'object' && json !== null ? json : {}) as Record<
			string,
			unknown
		>
		if (!answer.ok) {
			return { refused: typeof record.code === 'string' ? record.code : 'unavailable' }
		}
		return answer.status === 204 ? { done: true } : record
	} catch {
		return { refused: 'unavailable' }
	}
}

export const UNAVAILABLE: Refused = { refused: 'unavailable' }

export function isRefused(value: unknown): value is Refused {
	return typeof (value as Refused).refused === 'string'
}

function isEntry(value: unknown, date: 'updated' | 'deleted'): boolean {
	const entry = value as Record<string, unknown> | null
	return (
		typeof entry === 'object' &&
		entry !== null &&
		typeof entry.name === 'string' &&
		typeof entry.title === 'string' &&
		typeof entry[date] === 'number' &&
		isThumbnail(entry.thumbnail)
	)
}

/** The revision of a preview: absent, null or a revision number (change `board-thumbnails`). */
function isThumbnail(value: unknown): boolean {
	return (
		value === undefined || value === null || (Number.isInteger(value) && (value as number) >= 0)
	)
}

function isFolder(value: unknown): boolean {
	const folder = value as Record<string, unknown> | null
	return (
		typeof folder === 'object' &&
		folder !== null &&
		typeof folder.id === 'string' &&
		(typeof folder.name === 'string' || folder.name === null) &&
		typeof folder.default === 'boolean'
	)
}

/** The boards and folders of the signed-in owner. */
export async function readDocuments(
	fetcher: Fetcher,
	csrf: string,
): Promise<DocumentsList | Refused> {
	const answer = await call(fetcher, DOCUMENTS, csrf, 'GET')
	if (isRefused(answer)) return answer
	const { folders, mine, shared, trash } = answer
	const all = (list: unknown, valid: (entry: Record<string, unknown>) => boolean) =>
		Array.isArray(list) && list.every((entry) => valid(entry as Record<string, unknown>))
	const valid =
		all(folders, isFolder) &&
		all(mine, (e) => isEntry(e, 'updated') && typeof e.folder === 'string') &&
		all(
			shared,
			(e) => isEntry(e, 'updated') && isFolder(e.folder) && typeof e.creator === 'string',
		) &&
		all(trash, (e) => isEntry(e, 'deleted'))
	return valid ? (answer as unknown as DocumentsList) : UNAVAILABLE
}

/** A name answered by the server, or the refusal. */
function named(answer: Record<string, unknown> | Refused): { name: string } | Refused {
	if (isRefused(answer)) return answer
	return typeof answer.name === 'string' ? { name: answer.name } : UNAVAILABLE
}

/** An empty answer, or the refusal. */
function done(answer: Record<string, unknown> | Refused): { done: true } | Refused {
	if (isRefused(answer)) return answer
	return answer.done === true ? { done: true } : UNAVAILABLE
}

/** Creates a board of the signed-in owner: its name. */
export async function createBoard(
	fetcher: Fetcher,
	csrf: string,
): Promise<{ name: string } | Refused> {
	return named(await call(fetcher, DOCUMENTS, csrf, 'POST'))
}

/** Sets the title of `board`. */
export async function renameBoard(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	title: string,
): Promise<{ title: string } | Refused> {
	const answer = await call(fetcher, boardAddress(board, '/title'), csrf, 'PUT', { title })
	if (isRefused(answer)) return answer
	return typeof answer.title === 'string' ? { title: answer.title } : UNAVAILABLE
}

/** Makes a copy of `board` titled `title`: the name of the copy. */
export async function duplicateBoard(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	title: string,
): Promise<{ name: string } | Refused> {
	return named(await call(fetcher, boardAddress(board, '/duplicate'), csrf, 'POST', { title }))
}

/** Puts `board` in the trash. */
export async function deleteBoard(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, boardAddress(board), csrf, 'DELETE'))
}

/** Takes `board` out of the trash. */
export async function restoreBoard(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, boardAddress(board, '/restore'), csrf, 'POST'))
}

/** Removes `board` of the trash for good. */
export async function deleteForever(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, boardAddress(board, '/forever'), csrf, 'DELETE'))
}

/** The pages of `board`, in their order. */
export async function readPages(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<{ pages: BoardPage[] } | Refused> {
	const answer = await call(fetcher, boardAddress(board, '/pages'), csrf, 'GET')
	if (isRefused(answer)) return answer
	const pages = answer.pages
	const valid =
		Array.isArray(pages) &&
		pages.every(
			(p) =>
				typeof p === 'object' &&
				p !== null &&
				typeof (p as BoardPage).id === 'string' &&
				typeof (p as BoardPage).name === 'string',
		)
	return valid ? { pages: pages as BoardPage[] } : UNAVAILABLE
}

/** Imports the `.ttufx` file `bytes` as a new board of the signed-in owner: its name. */
export async function importBoard(
	fetcher: Fetcher,
	csrf: string,
	bytes: Uint8Array,
): Promise<{ name: string } | Refused> {
	return named(await call(fetcher, IMPORT, csrf, 'POST', bytes))
}

/** The document of `board` and its title (empty without one). */
export async function readDocument(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<{ document: Document; title: string } | Refused> {
	const answer = await call(fetcher, boardAddress(board, '/document'), csrf, 'GET')
	if (isRefused(answer)) return answer
	const { document, title } = answer
	if (typeof document !== 'object' || document === null) return UNAVAILABLE
	return { document: document as Document, title: typeof title === 'string' ? title : '' }
}

/** The bytes of the image `id` of the server, or `null` when it cannot be read. */
export async function readImage(fetcher: Fetcher, id: string): Promise<Uint8Array | null> {
	try {
		const answer = await fetcher(`/media/${encodeURIComponent(id)}`, { credentials: 'omit' })
		return answer.ok ? new Uint8Array(await answer.arrayBuffer()) : null
	} catch {
		return null
	}
}

/**
 * The document of `board`, its title and the bytes of the images it declares (change
 * `online-import-export`, design D4): what the Download of the documents page encodes.
 */
export async function readBoardFile(
	fetcher: Fetcher,
	csrf: string,
	board: string,
): Promise<
	{ document: Document; title: string; assets: { id: string; bytes: Uint8Array }[] } | Refused
> {
	const answer = await readDocument(fetcher, csrf, board)
	if (isRefused(answer)) return answer
	const assets: { id: string; bytes: Uint8Array }[] = []
	for (const { id } of answer.document.assets ?? []) {
		const bytes = await readImage(fetcher, id)
		if (bytes === null) return UNAVAILABLE
		assets.push({ id, bytes })
	}
	return { ...answer, assets }
}

/** The address of the folders, or of the folder `id` and its route `rest`. */
function folderAddress(id?: string, rest = ''): string {
	return id === undefined ? '/folders' : `/folders/${encodeURIComponent(id)}${rest}`
}

/** Creates a folder of the signed-in owner named `name`: its id (change `board-folders`). */
export async function createFolder(
	fetcher: Fetcher,
	csrf: string,
	name: string,
): Promise<{ id: string } | Refused> {
	const answer = await call(fetcher, folderAddress(), csrf, 'POST', { name })
	if (isRefused(answer)) return answer
	return typeof answer.id === 'string' ? { id: answer.id } : UNAVAILABLE
}

/** Renames the folder `id` of the signed-in owner. */
export async function renameFolder(
	fetcher: Fetcher,
	csrf: string,
	id: string,
	name: string,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, folderAddress(id, '/name'), csrf, 'PUT', { name }))
}

/** Deletes the folder `id` of the signed-in owner; its boards go back to the default folder. */
export async function deleteFolder(
	fetcher: Fetcher,
	csrf: string,
	id: string,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, folderAddress(id), csrf, 'DELETE'))
}

/** Moves `board` into the folder `folder` of the signed-in owner. */
export async function moveBoard(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	folder: string,
): Promise<{ done: true } | Refused> {
	return done(await call(fetcher, boardAddress(board, '/folder'), csrf, 'PUT', { folder }))
}

/** The address of the documents page. */
export function documentsAddress(): string {
	return DOCUMENTS
}

/** True when `location` is the address of the documents page. */
export function isDocumentsAddress(location: { pathname: string }): boolean {
	return location.pathname.replace(/\/+$/, '') === DOCUMENTS
}
