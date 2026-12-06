import { describe, expect, it, vi } from 'vitest'
import {
	createBoard,
	deleteBoard,
	deleteForever,
	documentsAddress,
	duplicateBoard,
	importBoard,
	isDocumentsAddress,
	readDocument,
	readDocuments,
	readPages,
	renameBoard,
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
	mine: [{ name: 'a', title: 'Plan', updated: 2 }],
	shared: [{ name: 'b', title: '', updated: 1 }],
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
