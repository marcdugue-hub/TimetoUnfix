import { describe, expect, it, vi } from 'vitest'
import {
	createBoard,
	createFolder,
	deleteBoard,
	deleteFolder,
	deleteForever,
	documentsAddress,
	duplicateBoard,
	importBoard,
	isDocumentsAddress,
	moveBoard,
	readDocument,
	readDocuments,
	readPages,
	renameBoard,
	renameFolder,
	restoreBoard,
} from './documents'

/** A fake `fetch` answering `status` with the JSON `body` (no body for 204). */
function fakeFetch(status: number, body?: unknown) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(body === undefined ? null : JSON.stringify(body), { status }),
	)
}

/** The header `name` of a call of a fake `fetch`. */
function header(init: RequestInit | undefined, name: string): string | null {
	return new Headers(init?.headers).get(name)
}

/** The address and options of the only call of `fetcher`. */
function onlyCall(fetcher: ReturnType<typeof fakeFetch>) {
	expect(fetcher).toHaveBeenCalledTimes(1)
	const [address, init] = fetcher.mock.calls[0] ?? []
	expect(init?.credentials).toBe('same-origin')
	expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
	return { address: String(address), init }
}

const LIST = {
	folders: [
		{ id: 'f-default', name: 'Ada', default: true },
		{ id: 'f-clients', name: 'Clients', default: false },
	],
	mine: [{ name: 'a', title: 'Plan', updated: 2, folder: 'f-clients' }],
	shared: [
		{
			name: 'b',
			title: '',
			updated: 1,
			folder: { id: 'f-bea', name: null, default: true },
			creator: 'Bea Example',
		},
	],
	trash: [{ name: 't', title: 'Old', deleted: 3 }],
}

describe('The documents page on the page (change documents-page, design D8)', () => {
	it('reads the boards of the owner', async () => {
		const fetcher = fakeFetch(200, LIST)
		expect(await readDocuments(fetcher, 'csrf-1')).toEqual(LIST)
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/documents')
		expect(init?.method ?? 'GET').toBe('GET')
	})

	it('creates a board with a POST', async () => {
		const fetcher = fakeFetch(200, { name: 'n1' })
		expect(await createBoard(fetcher, 'csrf-1')).toEqual({ name: 'n1' })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/documents')
		expect(init?.method).toBe('POST')
	})

	it('renames a board with a PUT of its title', async () => {
		const fetcher = fakeFetch(200, { title: 'Target' })
		expect(await renameBoard(fetcher, 'csrf-1', 'my board', 'Target')).toEqual({
			title: 'Target',
		})
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/board/my%20board/title')
		expect(init?.method).toBe('PUT')
		expect(header(init, 'Content-Type')).toBe('application/json')
		expect(JSON.parse(String(init?.body))).toEqual({ title: 'Target' })
	})

	it('duplicates a board with the title of the copy', async () => {
		const fetcher = fakeFetch(200, { name: 'c1' })
		expect(await duplicateBoard(fetcher, 'csrf-1', 'a', 'Copy of Plan')).toEqual({ name: 'c1' })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/board/a/duplicate')
		expect(init?.method).toBe('POST')
		expect(JSON.parse(String(init?.body))).toEqual({ title: 'Copy of Plan' })
	})

	it('deletes, restores and deletes forever a board', async () => {
		const cases = [
			[deleteBoard, 'DELETE', '/board/a'],
			[restoreBoard, 'POST', '/board/a/restore'],
			[deleteForever, 'DELETE', '/board/a/forever'],
		] as const
		for (const [call, method, path] of cases) {
			const fetcher = fakeFetch(204)
			expect(await call(fetcher, 'csrf-1', 'a')).toEqual({ done: true })
			const { address, init } = onlyCall(fetcher)
			expect(address).toBe(path)
			expect(init?.method).toBe(method)
		}
	})

	it('reads the pages of a board', async () => {
		const pages = [
			{ id: 'p1', name: 'Today' },
			{ id: 'p2', name: 'Target' },
		]
		const fetcher = fakeFetch(200, { pages })
		expect(await readPages(fetcher, 'csrf-1', 'a')).toEqual({ pages })
		const { address } = onlyCall(fetcher)
		expect(address).toBe('/board/a/pages')
	})

	it('gives the code of a refused answer', async () => {
		const fetcher = fakeFetch(400, { code: 'bad-title' })
		expect(await renameBoard(fetcher, 'csrf-1', 'a', ' ')).toEqual({ refused: 'bad-title' })
		const quota = fakeFetch(400, { code: 'quota-exceeded' })
		expect(await duplicateBoard(quota, 'csrf-1', 'a', 'Copy')).toEqual({
			refused: 'quota-exceeded',
		})
		const broken = vi.fn(async () => {
			throw new Error('offline')
		})
		expect(await readDocuments(broken, 'csrf-1')).toEqual({ refused: 'unavailable' })
		expect(broken).toHaveBeenCalledTimes(1)
	})

	it('names the address of the documents page', () => {
		expect(documentsAddress()).toBe('/documents')
		expect(isDocumentsAddress({ pathname: '/documents' })).toBe(true)
		expect(isDocumentsAddress({ pathname: '/documents/' })).toBe(true)
		expect(isDocumentsAddress({ pathname: '/' })).toBe(false)
	})
})

describe('The import and the document of a board (change online-import-export, design D1, D4)', () => {
	it('imports a file by posting its bytes with the token: the name of the new board', async () => {
		const fetcher = fakeFetch(200, { name: 'n1' })
		const bytes = new Uint8Array([80, 75, 3, 4])
		expect(await importBoard(fetcher, 'csrf-1', bytes)).toEqual({ name: 'n1' })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/documents/import')
		expect(init?.method).toBe('POST')
		expect(header(init, 'Content-Type')).toBe('application/octet-stream')
		expect(init?.body).toBe(bytes)
	})

	it('gives the code of a refused import', async () => {
		const fetcher = fakeFetch(400, { code: 'too-new' })
		expect(await importBoard(fetcher, 'csrf-1', new Uint8Array([1]))).toEqual({
			refused: 'too-new',
		})
		const large = fakeFetch(413, { code: 'too-large' })
		expect(await importBoard(large, 'csrf-1', new Uint8Array([1]))).toEqual({
			refused: 'too-large',
		})
	})

	it('reads the document of a board and its title', async () => {
		const document = { pages: [{ id: 'page-0', name: 'Page 1', shapes: [] }], shapes: [] }
		const fetcher = fakeFetch(200, { document, title: 'Plan' })
		expect(await readDocument(fetcher, 'csrf-1', 'a b')).toEqual({ document, title: 'Plan' })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/board/a%20b/document')
		expect(init?.method ?? 'GET').toBe('GET')
		const untitled = fakeFetch(200, { document, title: null })
		expect(await readDocument(untitled, 'csrf-1', 'a')).toEqual({ document, title: '' })
	})

	it('gives the code of a refused document', async () => {
		const fetcher = fakeFetch(400, { code: 'in-trash' })
		expect(await readDocument(fetcher, 'csrf-1', 't')).toEqual({ refused: 'in-trash' })
	})
})

describe('A board belongs to one folder of its creator', () => {
	it('reads the folders, the folder of each board and the creator of a shared board', async () => {
		const fetcher = fakeFetch(200, LIST)
		const list = await readDocuments(fetcher, 'csrf-1')
		expect(list).toEqual(LIST)
		if ('refused' in list) throw new Error('refused')
		expect(list.folders[0]).toEqual({ id: 'f-default', name: 'Ada', default: true })
		expect(list.mine[0]?.folder).toBe('f-clients')
		expect(list.shared[0]?.folder).toEqual({ id: 'f-bea', name: null, default: true })
		expect(list.shared[0]?.creator).toBe('Bea Example')
	})

	it('refuses a listing without folders or without the folder of a board', async () => {
		const { folders: _folders, ...withoutFolders } = LIST
		expect(await readDocuments(fakeFetch(200, withoutFolders), 'csrf-1')).toEqual({
			refused: 'unavailable',
		})
		const unplaced = { ...LIST, mine: [{ name: 'a', title: 'Plan', updated: 2 }] }
		expect(await readDocuments(fakeFetch(200, unplaced), 'csrf-1')).toEqual({
			refused: 'unavailable',
		})
		const noCreator = {
			...LIST,
			shared: [{ name: 'b', title: '', updated: 1, folder: LIST.folders[0] }],
		}
		expect(await readDocuments(fakeFetch(200, noCreator), 'csrf-1')).toEqual({
			refused: 'unavailable',
		})
	})
})

describe('An owner creates, renames and deletes its folders', () => {
	it('creates a folder with a POST of its name: its id', async () => {
		const fetcher = fakeFetch(200, { id: 'f1' })
		expect(await createFolder(fetcher, 'csrf-1', 'Clients')).toEqual({ id: 'f1' })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/folders')
		expect(init?.method).toBe('POST')
		expect(header(init, 'Content-Type')).toBe('application/json')
		expect(JSON.parse(String(init?.body))).toEqual({ name: 'Clients' })
	})

	it('renames a folder with a PUT of its name', async () => {
		const fetcher = fakeFetch(204)
		expect(await renameFolder(fetcher, 'csrf-1', 'f 1', 'Customers')).toEqual({ done: true })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/folders/f%201/name')
		expect(init?.method).toBe('PUT')
		expect(JSON.parse(String(init?.body))).toEqual({ name: 'Customers' })
	})

	it('deletes a folder with a DELETE', async () => {
		const fetcher = fakeFetch(204)
		expect(await deleteFolder(fetcher, 'csrf-1', 'f1')).toEqual({ done: true })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/folders/f1')
		expect(init?.method).toBe('DELETE')
	})

	it('gives the code of a refused folder', async () => {
		const cases = [
			[400, 'bad-folder-name'],
			[400, 'too-many-folders'],
			[400, 'default-folder'],
			[404, 'not-found'],
			[403, 'forbidden'],
		] as const
		for (const [status, code] of cases) {
			expect(await createFolder(fakeFetch(status, { code }), 'csrf-1', 'C')).toEqual({
				refused: code,
			})
			expect(await renameFolder(fakeFetch(status, { code }), 'csrf-1', 'f1', 'C')).toEqual({
				refused: code,
			})
			expect(await deleteFolder(fakeFetch(status, { code }), 'csrf-1', 'f1')).toEqual({
				refused: code,
			})
		}
		expect(await createFolder(fakeFetch(200, {}), 'csrf-1', 'C')).toEqual({
			refused: 'unavailable',
		})
	})
})

describe('Move to moves a board to another folder', () => {
	it('moves a board with a PUT of the folder id', async () => {
		const fetcher = fakeFetch(204)
		expect(await moveBoard(fetcher, 'csrf-1', 'my board', 'f1')).toEqual({ done: true })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/board/my%20board/folder')
		expect(init?.method).toBe('PUT')
		expect(JSON.parse(String(init?.body))).toEqual({ folder: 'f1' })
	})

	it('gives the code of a refused move', async () => {
		const cases = [
			[400, 'in-trash'],
			[404, 'not-found'],
			[403, 'forbidden'],
		] as const
		for (const [status, code] of cases) {
			expect(await moveBoard(fakeFetch(status, { code }), 'csrf-1', 'a', 'f1')).toEqual({
				refused: code,
			})
		}
	})
})

describe('The server keeps one preview per board, by revision', () => {
	it('The listing gives the revision of a preview and no board contents — the page reads it', async () => {
		const listed = {
			...LIST,
			mine: [{ ...LIST.mine[0], thumbnail: 4 }],
			shared: [{ ...LIST.shared[0], thumbnail: null }],
		}
		const list = await readDocuments(fakeFetch(200, listed), 'csrf-1')
		if ('refused' in list) throw new Error('refused')
		expect(list.mine[0]?.thumbnail).toBe(4)
		expect(list.shared[0]?.thumbnail).toBeNull()
		const broken = { ...LIST, mine: [{ ...LIST.mine[0], thumbnail: 'png bytes' }] }
		expect(await readDocuments(fakeFetch(200, broken), 'csrf-1')).toEqual({
			refused: 'unavailable',
		})
	})
})
