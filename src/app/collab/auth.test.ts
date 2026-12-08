import { describe, expect, it, vi } from 'vitest'
import {
	deleteAccount,
	readAccountMarker,
	readSession,
	readSignInMarker,
	reauthAddress,
	signOut,
	startAddress,
	storeName,
} from './auth'

/** A fake `fetch` answering `status` with the JSON `body` (or a text that is not JSON). */
function fakeFetch(status: number, body: unknown) {
	return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
		const text = typeof body === 'string' ? body : JSON.stringify(body)
		// A 204 answer has no body at all (a Response refuses one, even empty).
		return new Response(text === '' ? null : text, { status })
	})
}

describe('The sign-in marker of the address (change owner-auth, design D8)', () => {
	it.each(['refused', 'failed'] as const)('reads sign-in=%s and removes it', (marker) => {
		const replace = vi.fn()
		const read = readSignInMarker(
			{ pathname: '/', search: `?board=a&sign-in=${marker}`, hash: '' },
			replace,
		)
		expect(read).toBe(marker)
		expect(replace).toHaveBeenCalledWith('/?board=a')
	})

	it('reads nothing and changes nothing without a marker', () => {
		const replace = vi.fn()
		expect(readSignInMarker({ pathname: '/', search: '?board=a', hash: '' }, replace)).toBeNull()
		expect(replace).not.toHaveBeenCalled()
	})
})

describe('The start address of a sign-in', () => {
	it('returns to the page address', () => {
		expect(startAddress('google', { pathname: '/', search: '?board=a' })).toBe(
			'/auth/google/start?return=%2F%3Fboard%3Da',
		)
		expect(startAddress('microsoft', { pathname: '/', search: '' })).toBe(
			'/auth/microsoft/start?return=%2F',
		)
	})
})

describe('The session of the page', () => {
	it('reads the answer of the server', async () => {
		const answer = { signedIn: true, name: 'Ada', csrf: 'token-1', providers: ['google'] }
		const fetcher = fakeFetch(200, answer)
		expect(await readSession(fetcher)).toEqual(answer)
		expect(fetcher).toHaveBeenCalledWith(
			'/auth/session',
			expect.objectContaining({ credentials: 'same-origin' }),
		)
	})

	it('is signed out with both providers when the server gives no session', async () => {
		expect(await readSession(fakeFetch(200, '<!doctype html>'))).toEqual({
			signedIn: false,
			providers: ['google', 'microsoft'],
		})
		const failing = vi.fn(async () => {
			throw new Error('offline')
		})
		expect(await readSession(failing)).toEqual({
			signedIn: false,
			providers: ['google', 'microsoft'],
		})
	})
})

describe('The account requests carry the CSRF token', () => {
	it('stores a name', async () => {
		const fetcher = fakeFetch(200, { name: 'Ada' })
		expect(await storeName(fetcher, 'token-1', ' Ada ')).toBe('Ada')
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/auth/name')
		expect(init?.method).toBe('POST')
		expect(new Headers(init?.headers).get('X-CSRF-Token')).toBe('token-1')
		expect(JSON.parse(String(init?.body))).toEqual({ name: ' Ada ' })
	})

	it('answers null when the name is refused', async () => {
		expect(await storeName(fakeFetch(400, { code: 'bad-name' }), 'token-1', '')).toBeNull()
	})

	it('signs out', async () => {
		const fetcher = fakeFetch(204, '')
		expect(await signOut(fetcher, 'token-1')).toBe(true)
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/auth/sign-out')
		expect(init?.method).toBe('POST')
		expect(new Headers(init?.headers).get('X-CSRF-Token')).toBe('token-1')
		expect(await signOut(fakeFetch(403, { code: 'forbidden' }), 'token-1')).toBe(false)
	})
})

describe('The deletion of the account (change account-deletion-privacy, design D8)', () => {
	it('deletes the account with the token', async () => {
		const fetcher = fakeFetch(204, '')
		expect(await deleteAccount(fetcher, 'token-1')).toBe('deleted')
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/auth/account')
		expect(init?.method).toBe('DELETE')
		expect(init?.credentials).toBe('same-origin')
		expect(new Headers(init?.headers).get('X-CSRF-Token')).toBe('token-1')
	})

	it('answers failed when the deletion is refused or fails', async () => {
		expect(await deleteAccount(fakeFetch(403, { code: 'forbidden' }), 'token-1')).toBe('failed')
		expect(await deleteAccount(fakeFetch(503, { code: 'unavailable' }), 'token-1')).toBe('failed')
		const failing = vi.fn(async () => {
			throw new Error('offline')
		})
		expect(await deleteAccount(failing, 'token-1')).toBe('failed')
	})

	it('answers reauth when the server asks for a fresh sign-in (change privacy-reauth-retention)', async () => {
		expect(await deleteAccount(fakeFetch(403, { code: 'reauth-required' }), 'token-1')).toBe(
			'reauth',
		)
	})
})

describe('The re-authentication before a deletion (change privacy-reauth-retention, design D6)', () => {
	it('starts at the provider and comes back to the deletion dialog', () => {
		expect(reauthAddress('microsoft')).toBe(
			'/auth/microsoft/start?reauth=1&return=%2Fdocuments%3Faccount%3Ddelete',
		)
		expect(reauthAddress('google')).toBe(
			'/auth/google/start?reauth=1&return=%2Fdocuments%3Faccount%3Ddelete',
		)
	})

	it('reads account=delete, removes it and keeps sign-in for readSignInMarker', () => {
		const replace = vi.fn()
		const location = {
			pathname: '/documents',
			search: '?account=delete&sign-in=refused',
			hash: '',
		}
		expect(readAccountMarker(location, replace)).toBe(true)
		expect(replace).toHaveBeenCalledWith('/documents?sign-in=refused')
	})

	it('reads nothing and changes nothing without the marker', () => {
		const replace = vi.fn()
		expect(readAccountMarker({ pathname: '/documents', search: '', hash: '' }, replace)).toBe(false)
		expect(replace).not.toHaveBeenCalled()
	})

	it('keeps the provider of the session', async () => {
		const answer = {
			signedIn: true,
			name: 'Ada',
			csrf: 'token-1',
			providers: ['google', 'microsoft'],
			provider: 'microsoft',
		}
		expect((await readSession(fakeFetch(200, answer))).provider).toBe('microsoft')
	})
})
