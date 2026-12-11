/**
 * The theme of the online server on the page (change `server-theme`, design D7): the only module
 * of the page that names the `/theme` routes. It takes `fetch` as a parameter, so that tests
 * drive it without a server.
 */

import type { Fetcher } from './auth'

/** The logo of a theme: its address under `/theme/`, its alt text and its optional link. */
export interface ServerLogo {
	src: string
	alt: string
	link: string | null
}

/** What the page keeps of `GET /theme`. */
export interface ServerTheme {
	stylesheet: string | null
	logo: ServerLogo | null
}

/** The theme of a server without one: the neutral default. */
export const NO_THEME: ServerTheme = { stylesheet: null, logo: null }

/** The theme the server describes, or the neutral default. */
export async function readTheme(_fetcher: Fetcher): Promise<ServerTheme> {
	return NO_THEME
}
