/**
 * The sign-in of the owners on the page (change `owner-auth`, design D8): the only module of the
 * page that talks to the `/auth/` routes of the server.
 */

/** The marker a refused or failed sign-in leaves in the page address. */
export type SignInMarker = 'refused' | 'failed'

/** What `GET /auth/session` answers. */
export interface SessionInfo {
	signedIn: boolean
	name?: string
	csrf?: string
	providers: string[]
}

/** The `fetch` the module is given, so that tests drive it without a server. */
export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>

export function readSignInMarker(
	_location: { pathname: string; search: string; hash: string },
	_replace: (address: string) => void,
): SignInMarker | null {
	throw new Error('not implemented')
}

export function startAddress(
	_provider: string,
	_page: { pathname: string; search: string },
): string {
	throw new Error('not implemented')
}

export async function readSession(_fetcher: Fetcher): Promise<SessionInfo> {
	throw new Error('not implemented')
}

export async function storeName(
	_fetcher: Fetcher,
	_csrf: string,
	_name: string,
): Promise<string | null> {
	throw new Error('not implemented')
}

export async function signOut(_fetcher: Fetcher, _csrf: string): Promise<boolean> {
	throw new Error('not implemented')
}
