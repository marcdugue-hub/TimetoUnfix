/**
 * The privacy page on the page (change `account-deletion-privacy`, design D9): its address, and
 * the facts the server gives from its configuration. It takes `fetch` as a parameter, so that
 * tests drive it without a server.
 */

import type { Fetcher } from './auth'

/** What `GET /privacy/facts` answers (design D2). */
export interface PrivacyFacts {
	contact: string | null
	country: string | null
	trashDays: number
	versionDays: number
	imageDays: number
}

/** True when the page address is the privacy page, `/privacy` (trailing slashes ignored). */
export function isPrivacyAddress(_location: { pathname: string }): boolean {
	throw new Error('not implemented')
}

/** The facts of the privacy page, or `null` when the server gives none. */
export async function readPrivacyFacts(_fetcher: Fetcher): Promise<PrivacyFacts | null> {
	throw new Error('not implemented')
}
