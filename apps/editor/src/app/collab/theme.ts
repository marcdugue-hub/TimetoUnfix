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

/** A text that starts with `prefix`, else `null`. */
function startingWith(value: unknown, prefix: string): string | null {
	return typeof value === 'string' && value.startsWith(prefix) && value.length > prefix.length
		? value
		: null
}

/** The logo of the description when it has the expected shape, else `null`. */
function logoOf(value: unknown): ServerLogo | null {
	if (typeof value !== 'object' || value === null) return null
	const logo = value as Partial<Record<keyof ServerLogo, unknown>>
	const src = startingWith(logo.src, '/theme/')
	if (src === null || typeof logo.alt !== 'string' || logo.alt.trim() === '') return null
	return { src, alt: logo.alt, link: startingWith(logo.link, 'https://') }
}

/** The theme the server describes, or the neutral default. */
export async function readTheme(fetcher: Fetcher): Promise<ServerTheme> {
	try {
		const answer = await fetcher('/theme', { cache: 'no-store' })
		if (!answer.ok) return NO_THEME
		const body = (await answer.json()) as unknown
		if (typeof body !== 'object' || body === null) return NO_THEME
		const theme = body as Partial<Record<keyof ServerTheme, unknown>>
		return { stylesheet: startingWith(theme.stylesheet, '/theme/'), logo: logoOf(theme.logo) }
	} catch {
		return NO_THEME
	}
}
