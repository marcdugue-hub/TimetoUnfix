import { describe, expect, it, vi } from 'vitest'
import { newLink, readLinks, setLink } from './links'

/** A fake `fetch` answering `status` with the JSON `body`. */
function fakeFetch(status: number, body: unknown) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(JSON.stringify(body), { status }),
	)
}

/** The header `name` of the call `call` of a fake `fetch`. */
function header(init: RequestInit | undefined, name: string): string | null {
	return new Headers(init?.headers).get(name)
}

const TOKEN = 'Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE'

describe('The links of a board on the page (change guest-links, design D2)', () => {
	it('reads the links with the CSRF token of the session', async () => {
		const answer = { guest: { token: TOKEN, pages: ['p1'] }, reader: null }
		const fetcher = fakeFetch(200, answer)
		expect(await readLinks(fetcher, 'csrf-1', 'my board')).toEqual(answer)
		expect(fetcher).toHaveBeenCalledTimes(1)
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/board/my%20board/links')
		expect(init?.method ?? 'GET').toBe('GET')
		expect(init?.credentials).toBe('same-origin')
		expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
	})

	it('sets the pages of a link with a PUT', async () => {
		const fetcher = fakeFetch(200, { token: TOKEN, pages: ['p1', 'p2'] })
		expect(await setLink(fetcher, 'csrf-1', 'a', 'guest', ['p1', 'p2'])).toEqual({
			token: TOKEN,
			pages: ['p1', 'p2'],
		})
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/board/a/links/guest')
		expect(init?.method).toBe('PUT')
		expect(init?.credentials).toBe('same-origin')
		expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
		expect(JSON.parse(String(init?.body))).toEqual({ pages: ['p1', 'p2'] })
	})

	it('draws a new token with a POST', async () => {
		const fetcher = fakeFetch(200, { token: TOKEN, pages: ['p1'] })
		expect(await newLink(fetcher, 'csrf-1', 'a', 'reader')).toEqual({ token: TOKEN, pages: ['p1'] })
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/board/a/links/reader/new')
		expect(init?.method).toBe('POST')
		expect(init?.credentials).toBe('same-origin')
		expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
	})

	it('gives null for a refused answer', async () => {
		const refused = fakeFetch(403, { code: 'forbidden' })
		expect(await readLinks(refused, 'csrf-1', 'a')).toBeNull()
		expect(await setLink(refused, 'csrf-1', 'a', 'guest', ['p1'])).toBeNull()
		expect(await newLink(refused, 'csrf-1', 'a', 'guest')).toBeNull()
		expect(refused).toHaveBeenCalledTimes(3)
	})

	it('gives null when the network fails', async () => {
		const failing = vi.fn(async () => {
			throw new Error('offline')
		})
		expect(await readLinks(failing, 'csrf-1', 'a')).toBeNull()
		expect(failing).toHaveBeenCalledTimes(1)
	})
})
