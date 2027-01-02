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
	/** The days a session lives (change `privacy-reauth-retention`, design D7). */
	sessionDays: number
	/** The days the host keeps the log lines, or null when the server states none. */
	logDays: number | null
}

/** True when the page address is the privacy page, `/privacy` (trailing slashes ignored). */
export function isPrivacyAddress(location: { pathname: string }): boolean {
	return location.pathname.replace(/\/+$/, '') === '/privacy'
}

/** The facts of the privacy page, or `null` when the server gives none. */
export async function readPrivacyFacts(fetcher: Fetcher): Promise<PrivacyFacts | null> {
	try {
		const answer = await fetcher('/privacy/facts', { cache: 'no-store' })
		if (!answer.ok) return null
		const body = (await answer.json()) as Partial<PrivacyFacts>
		const days = (n: unknown) => (typeof n === 'number' ? n : 0)
		return {
			contact: typeof body.contact === 'string' ? body.contact : null,
			country: typeof body.country === 'string' ? body.country : null,
			trashDays: days(body.trashDays),
			versionDays: days(body.versionDays),
			imageDays: days(body.imageDays),
			sessionDays: days(body.sessionDays),
			logDays: typeof body.logDays === 'number' ? body.logDays : null,
		}
	} catch {
		return null
	}
}
