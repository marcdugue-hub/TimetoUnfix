import { describe, expect, it, vi } from 'vitest'
import { createVersion, readVersions, restoreVersion } from './versions'

/** A fake `fetch` answering `status` with the JSON `body` (no body for 204). */
function fakeFetch(status: number, body?: unknown) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(body === undefined ? null : JSON.stringify(body), { status }),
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

const VERSIONS = [
	{ id: 7, time: 2000, kind: 'before-restore' },
	{ id: 3, time: 1000, kind: 'daily' },
]

describe('The versions of a board on the page (change document-versions, design D9)', () => {
	it('reads the versions of a board', async () => {
		const fetcher = fakeFetch(200, { versions: VERSIONS })
		expect(await readVersions(fetcher, 'csrf-1', 'my board')).toEqual({ versions: VERSIONS })
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/board/my%20board/versions')
		expect(init?.method ?? 'GET').toBe('GET')
	})

	it('reads a version made by hand', async () => {
		const versions = [{ id: 9, time: 3000, kind: 'manual' }, ...VERSIONS]
		const fetcher = fakeFetch(200, { versions })
		expect(await readVersions(fetcher, 'csrf-1', 'a')).toEqual({ versions })
	})

	it('gives the code of a refused list', async () => {
		const fetcher = fakeFetch(429, { code: 'rate-limited' })
		expect(await readVersions(fetcher, 'csrf-1', 'a')).toEqual({ refused: 'rate-limited' })
	})

	it('refuses a malformed list', async () => {
		const fetcher = fakeFetch(200, { versions: [{ id: 'x' }] })
		expect(await readVersions(fetcher, 'csrf-1', 'a')).toEqual({ refused: 'unavailable' })
	})

	it('restores a version with a POST', async () => {
		const fetcher = fakeFetch(200, {})
		expect(await restoreVersion(fetcher, 'csrf-1', 'my board', 7)).toBeNull()
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/board/my%20board/versions/7/restore')
		expect(init?.method).toBe('POST')
	})

	it.each([
		[429, 'rate-limited'],
		[404, 'no-version'],
		[507, 'disk-low'],
		[400, 'too-many-shapes'],
		[403, 'forbidden'],
	])('gives the code of a restore answered %i', async (status, code) => {
		const fetcher = fakeFetch(status, { code })
		expect(await restoreVersion(fetcher, 'csrf-1', 'a', 7)).toBe(code)
	})

	it('creates a version with a POST', async () => {
		const fetcher = fakeFetch(201, { id: 9, time: 3000, kind: 'manual' })
		await expect(createVersion(fetcher, 'csrf-1', 'my board')).resolves.toBeNull()
		const { address, init } = onlyCall(fetcher)
		expect(address).toBe('/board/my%20board/versions')
		expect(init?.method).toBe('POST')
	})

	it.each([
		[429, 'rate-limited'],
		[507, 'disk-low'],
		[400, 'in-trash'],
		[403, 'forbidden'],
	])('gives the code of a creation answered %i', async (status, code) => {
		const fetcher = fakeFetch(status, { code })
		await expect(createVersion(fetcher, 'csrf-1', 'a')).resolves.toBe(code)
	})

	it('gives unavailable when the server cannot be reached', async () => {
		const fetcher = vi.fn(async () => {
			throw new TypeError('offline')
		})
		expect(await restoreVersion(fetcher, 'csrf-1', 'a', 7)).toBe('unavailable')
	})
})
