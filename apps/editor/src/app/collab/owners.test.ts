import { describe, expect, it, vi } from 'vitest'
import { addOwner, readOwners, removeOwner } from './owners'

/** A fake `fetch` answering `status` with the JSON `body`. */
function fakeFetch(status: number, body: unknown) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(JSON.stringify(body), { status }),
	)
}

/** The header `name` of a call of a fake `fetch`. */
function header(init: RequestInit | undefined, name: string): string | null {
	return new Headers(init?.headers).get(name)
}

const LIST = {
	owners: [
		{ id: 1, name: 'Ada', creator: true, you: true },
		{ id: 2, name: null, creator: false, you: false },
	],
}

describe('The owners of a board on the page (change co-owners, design D3)', () => {
	it('reads the owners with the CSRF token of the session', async () => {
		const fetcher = fakeFetch(200, LIST)
		expect(await readOwners(fetcher, 'csrf-1', 'my board')).toEqual(LIST)
		expect(fetcher).toHaveBeenCalledTimes(1)
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/board/my%20board/owners')
		expect(init?.method ?? 'GET').toBe('GET')
		expect(init?.credentials).toBe('same-origin')
		expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
	})

	it('adds an owner by its address with a POST', async () => {
		const fetcher = fakeFetch(200, LIST)
		expect(await addOwner(fetcher, 'csrf-1', 'a', 'b@example.test')).toEqual(LIST)
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/board/a/owners')
		expect(init?.method).toBe('POST')
		expect(init?.credentials).toBe('same-origin')
		expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
		expect(header(init, 'Content-Type')).toBe('application/json')
		expect(JSON.parse(String(init?.body))).toEqual({ email: 'b@example.test' })
	})

	it('removes an owner with a DELETE', async () => {
		const fetcher = fakeFetch(200, { owners: [LIST.owners[0]] })
		expect(await removeOwner(fetcher, 'csrf-1', 'a', 2)).toEqual({ owners: [LIST.owners[0]] })
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/board/a/owners/2')
		expect(init?.method).toBe('DELETE')
		expect(init?.credentials).toBe('same-origin')
		expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
	})

	it('gives the code of a refused answer', async () => {
		const outside = fakeFetch(400, { code: 'not-whitelisted' })
		expect(await addOwner(outside, 'csrf-1', 'a', 'zed@example.test')).toEqual({
			refused: 'not-whitelisted',
		})
		expect(outside).toHaveBeenCalledTimes(1)
		const last = fakeFetch(400, { code: 'last-owner' })
		expect(await removeOwner(last, 'csrf-1', 'a', 1)).toEqual({ refused: 'last-owner' })
		const forbidden = fakeFetch(403, { code: 'forbidden' })
		expect(await readOwners(forbidden, 'csrf-1', 'a')).toEqual({ refused: 'forbidden' })
	})

	it('gives unavailable when the network fails', async () => {
		const broken = vi.fn(async () => {
			throw new TypeError('network')
		})
		expect(await readOwners(broken, 'csrf-1', 'a')).toEqual({ refused: 'unavailable' })
		expect(broken).toHaveBeenCalledTimes(1)
	})
})
