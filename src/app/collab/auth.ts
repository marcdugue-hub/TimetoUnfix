/**
 * The sign-in of the owners on the page (change `owner-auth`, design D8): the only module of the
 * page that talks to the `/auth/` routes of the server, on the page's own origin. It takes `fetch`
 * as a parameter, so that tests drive it without a server.
 */

import { documentsAddress } from './documents'

/** The marker a refused or failed sign-in leaves in the page address. */
export type SignInMarker = 'refused' | 'failed'

/** What `GET /auth/session` answers. */
export interface SessionInfo {
	signedIn: boolean
	name?: string
	csrf?: string
	providers: string[]
	/** The provider of the session's sign-in; null for an older session (change
	 * `privacy-reauth-retention`, design D5). */
	provider?: string | null
}

/** The `fetch` the module is given. */
export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>

/** The providers of a server that gave no session answer. */
const PROVIDERS = ['google', 'microsoft']

/** The name of the marker in the page address. */
const MARKER = 'sign-in'

/**
 * The marker of a refused or failed sign-in in the page address, removed from it with `replace`
 * (`history.replaceState`), so that a reload does not show it again.
 */
export function readSignInMarker(
	location: { pathname: string; search: string; hash: string },
	replace: (address: string) => void,
): SignInMarker | null {
	const params = new URLSearchParams(location.search)
	const marker = params.get(MARKER)
	if (marker === null) return null
	params.delete(MARKER)
	const query = params.toString()
	replace(`${location.pathname}${query ? `?${query}` : ''}${location.hash}`)
	return marker === 'refused' || marker === 'failed' ? marker : null
}

/** The address that starts a sign-in with `provider` and comes back to the page address. */
export function startAddress(provider: string, page: { pathname: string; search: string }): string {
	return `/auth/${encodeURIComponent(provider)}/start?return=${encodeURIComponent(`${page.pathname}${page.search}`)}`
}

/** The session of the browser on the server of the page. */
export async function readSession(fetcher: Fetcher): Promise<SessionInfo> {
	try {
		const answer = await fetcher('/auth/session', {
			credentials: 'same-origin',
			cache: 'no-store',
		})
		const body = (await answer.json()) as Partial<SessionInfo>
		if (!answer.ok || typeof body.signedIn !== 'boolean') throw new Error('no session answer')
		return {
			...body,
			signedIn: body.signedIn,
			providers: Array.isArray(body.providers) ? body.providers : PROVIDERS,
		}
	} catch {
		return { signedIn: false, providers: PROVIDERS }
	}
}

/** A state-changing request with the CSRF token of the session (design D4). */
function post(fetcher: Fetcher, address: string, csrf: string, body?: unknown): Promise<Response> {
	return fetcher(address, {
		method: 'POST',
		credentials: 'same-origin',
		headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
		body: body === undefined ? undefined : JSON.stringify(body),
	})
}

/** Stores the display name: the name the server kept, or `null` when it refused it. */
export async function storeName(
	fetcher: Fetcher,
	csrf: string,
	name: string,
): Promise<string | null> {
	try {
		const answer = await post(fetcher, '/auth/name', csrf, { name })
		if (!answer.ok) return null
		const body = (await answer.json()) as { name?: unknown }
		return typeof body.name === 'string' ? body.name : null
	} catch {
		return null
	}
}

/** Ends the session on the server: true when it did. */
export async function signOut(fetcher: Fetcher, csrf: string): Promise<boolean> {
	try {
		return (await post(fetcher, '/auth/sign-out', csrf)).ok
	} catch {
		return false
	}
}

/** What a deletion of the account came to: done, refused for a sign-in that is not recent
 * (change `privacy-reauth-retention`, design D6), or refused or failed otherwise. */
export type Deletion = 'deleted' | 'reauth' | 'failed'

/** Deletes the session's account on the server (change `account-deletion-privacy`, design D8). */
export async function deleteAccount(fetcher: Fetcher, csrf: string): Promise<Deletion> {
	try {
		const answer = await fetcher('/auth/account', {
			method: 'DELETE',
			credentials: 'same-origin',
			headers: { 'X-CSRF-Token': csrf },
		})
		if (answer.status === 204) return 'deleted'
		if (answer.status === 403) {
			const body = (await answer.json().catch(() => null)) as { code?: unknown } | null
			if (body?.code === 'reauth-required') return 'reauth'
		}
		return 'failed'
	} catch {
		return 'failed'
	}
}

/** The marker of the address that brings the owner back to the deletion dialog. */
const ACCOUNT_MARKER = 'account'

/** The address that re-authenticates the session at `provider` and comes back to the deletion
 * dialog of the documents page (change `privacy-reauth-retention`, design D6). */
export function reauthAddress(provider: string): string {
	const back = `${documentsAddress()}?${ACCOUNT_MARKER}=delete`
	return `/auth/${encodeURIComponent(provider)}/start?reauth=1&return=${encodeURIComponent(back)}`
}

/** Whether the page address holds the marker `account=delete`, removed from it with `replace`
 * (design D6); the other parameters, `sign-in` among them, stay. */
export function readAccountMarker(
	location: { pathname: string; search: string; hash: string },
	replace: (address: string) => void,
): boolean {
	const params = new URLSearchParams(location.search)
	if (params.get(ACCOUNT_MARKER) !== 'delete') return false
	params.delete(ACCOUNT_MARKER)
	const query = params.toString()
	replace(`${location.pathname}${query ? `?${query}` : ''}${location.hash}`)
	return true
}
