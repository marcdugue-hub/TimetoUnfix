import { describe, expect, it, vi } from 'vitest'
import {
	createTemplate,
	deleteTemplate,
	duplicateTemplate,
	importTemplate,
	readTemplate,
	readTemplates,
	renameTemplate,
	saveTemplate,
} from './templates'

/** A fake `fetch` answering `status` with the JSON `body` (no body for 204). */
function fakeFetch(status: number, body?: unknown) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(body === undefined ? null : JSON.stringify(body), { status }),
	)
}

/** A fake `fetch` answering 200 with the bytes `bytes`. */
function bytesFetch(bytes: Uint8Array) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(bytes as BodyInit, {
				status: 200,
				headers: { 'Content-Type': 'application/zip' },
			}),
	)
}

/** The address and options of the only call of `fetcher`, with its session checks. */
function onlyCall(fetcher: ReturnType<typeof fakeFetch>) {
	expect(fetcher).toHaveBeenCalledTimes(1)
	const [address, init] = fetcher.mock.calls[0] ?? []
	expect(init?.credentials).toBe('same-origin')
	expect(new Headers(init?.headers).get('X-CSRF-Token')).toBe('csrf-1')
	return { address: String(address), init }
}

const TEMPLATES = [
	{
		id: 'AAAAAAAAAAAAAAAAAAAAAB',
		title: 'Flow',
		page: 'Crews',
		elements: 2,
		images: 0,
		sha256: 'ab'.repeat(32),
		updated: 2000,
	},
	{
		id: 'AAAAAAAAAAAAAAAAAAAAAA',
		title: '',
		page: 'Page 1',
		elements: 0,
		images: 0,
		sha256: 'cd'.repeat(32),
		updated: 1000,
	},
]

const FILE = new Uint8Array([80, 75, 3, 4, 1, 2, 3])

describe('An owner lists its personal templates', () => {
	it('reads the templates of the owner', async () => {
		const fetcher = fakeFetch(200, { templates: TEMPLATES })
		expect(await readTemplates(fetcher, 'csrf-1')).toEqual({ templates: TEMPLATES })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/templates')
		expect(init?.method ?? 'GET').toBe('GET')
	})

	it('refuses a malformed list', async () => {
		const fetcher = fakeFetch(200, { templates: [{ id: 3 }] })
		expect(await readTemplates(fetcher, 'csrf-1')).toEqual({ refused: 'unavailable' })
	})

	it('gives the code of a refused list', async () => {
		const fetcher = fakeFetch(403, { code: 'forbidden' })
		expect(await readTemplates(fetcher, 'csrf-1')).toEqual({ refused: 'forbidden' })
	})
})

describe('An owner creates an empty personal template', () => {
	it('creates a template with a POST and no body', async () => {
		const fetcher = fakeFetch(200, { id: 'AAAAAAAAAAAAAAAAAAAAAC' })
		expect(await createTemplate(fetcher, 'csrf-1')).toEqual({ id: 'AAAAAAAAAAAAAAAAAAAAAC' })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/templates')
		expect(init?.method).toBe('POST')
		expect(init?.body).toBeUndefined()
	})
})

describe('An owner makes a personal template from a file', () => {
	it('sends the bytes of the file', async () => {
		const fetcher = fakeFetch(200, { id: 'AAAAAAAAAAAAAAAAAAAAAD' })
		expect(await importTemplate(fetcher, 'csrf-1', FILE)).toEqual({
			id: 'AAAAAAAAAAAAAAAAAAAAAD',
		})
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/templates/import')
		expect(init?.method).toBe('POST')
		expect(new Headers(init?.headers).get('Content-Type')).toBe('application/octet-stream')
		expect(init?.body).toBe(FILE)
	})

	it.each(['not-one-page', 'has-frames', 'too-large', 'invalid-file', 'bad-image'])(
		'gives the code %s of a refused file',
		async (code) => {
			const fetcher = fakeFetch(code === 'too-large' ? 413 : 400, { code })
			expect(await importTemplate(fetcher, 'csrf-1', FILE)).toEqual({ refused: code })
		},
	)
})

describe('An owner reads and saves its personal template', () => {
	it('reads the bytes of a template', async () => {
		const fetcher = bytesFetch(FILE)
		expect(await readTemplate(fetcher, 'csrf-1', 'a/b')).toEqual({ bytes: FILE })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/templates/a%2Fb')
		expect(init?.method ?? 'GET').toBe('GET')
	})

	it('gives the code of a template that is not found', async () => {
		const fetcher = fakeFetch(404, { code: 'not-found' })
		expect(await readTemplate(fetcher, 'csrf-1', 'x')).toEqual({ refused: 'not-found' })
	})

	it('saves a template with a PUT of its bytes', async () => {
		const fetcher = fakeFetch(204)
		expect(await saveTemplate(fetcher, 'csrf-1', 'AAAAAAAAAAAAAAAAAAAAAA', FILE)).toEqual({
			done: true,
		})
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/templates/AAAAAAAAAAAAAAAAAAAAAA')
		expect(init?.method).toBe('PUT')
		expect(new Headers(init?.headers).get('Content-Type')).toBe('application/octet-stream')
		expect(init?.body).toBe(FILE)
	})

	it('gives the code of a refused save', async () => {
		const fetcher = fakeFetch(400, { code: 'not-one-page' })
		expect(await saveTemplate(fetcher, 'csrf-1', 'x', FILE)).toEqual({
			refused: 'not-one-page',
		})
	})
})

describe('An owner renames, duplicates and deletes its personal templates', () => {
	it('renames a template', async () => {
		const fetcher = fakeFetch(204)
		expect(await renameTemplate(fetcher, 'csrf-1', 'AAAAAAAAAAAAAAAAAAAAAA', 'Crews')).toEqual({
			done: true,
		})
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/templates/AAAAAAAAAAAAAAAAAAAAAA/title')
		expect(init?.method).toBe('PUT')
		expect(JSON.parse(String(init?.body))).toEqual({ title: 'Crews' })
	})

	it('gives the code of a refused title', async () => {
		const fetcher = fakeFetch(400, { code: 'bad-title' })
		expect(await renameTemplate(fetcher, 'csrf-1', 'x', ' ')).toEqual({ refused: 'bad-title' })
	})

	it('duplicates a template under the title the page gives', async () => {
		const fetcher = fakeFetch(200, { id: 'AAAAAAAAAAAAAAAAAAAAAE' })
		expect(
			await duplicateTemplate(fetcher, 'csrf-1', 'AAAAAAAAAAAAAAAAAAAAAA', 'Copy of Teams'),
		).toEqual({ id: 'AAAAAAAAAAAAAAAAAAAAAE' })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/templates/AAAAAAAAAAAAAAAAAAAAAA/duplicate')
		expect(init?.method).toBe('POST')
		expect(JSON.parse(String(init?.body))).toEqual({ title: 'Copy of Teams' })
	})

	it('deletes a template', async () => {
		const fetcher = fakeFetch(204)
		expect(await deleteTemplate(fetcher, 'csrf-1', 'AAAAAAAAAAAAAAAAAAAAAA')).toEqual({
			done: true,
		})
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/templates/AAAAAAAAAAAAAAAAAAAAAA')
		expect(init?.method).toBe('DELETE')
	})
})

describe('An owner keeps a bounded number of personal templates', () => {
	it.each([
		[400, 'too-many-templates'],
		[429, 'import-running'],
		[507, 'disk-full'],
	])('gives the code of a write refused with %i %s', async (status, code) => {
		expect(await createTemplate(fakeFetch(status, { code }), 'csrf-1')).toEqual({ refused: code })
		expect(await importTemplate(fakeFetch(status, { code }), 'csrf-1', FILE)).toEqual({
			refused: code,
		})
	})

	it('gives unavailable when the server cannot be reached', async () => {
		const fetcher = vi.fn(async () => {
			throw new TypeError('offline')
		})
		expect(await readTemplate(fetcher, 'csrf-1', 'x')).toEqual({ refused: 'unavailable' })
		expect(await saveTemplate(fetcher, 'csrf-1', 'x', FILE)).toEqual({ refused: 'unavailable' })
	})
})
