import { parseUrl } from './ipc'

/** The schemes the shell hands to the system: a web address or a mail address, nothing else. */
const ALLOWED = new Set(['http:', 'https:', 'mailto:'])

/**
 * The address to open outside, or `null` when the shell must not open it. The page checks the
 * address with the core's rule before it asks; the shell checks again because the page is not
 * trusted. What is judged is what is opened: the address as the URL parser normalizes it.
 */
export function externalAddress(value: unknown): string | null {
	const text = parseUrl(value)
	if (text === null) return null
	let url: URL
	try {
		url = new URL(text)
	} catch {
		return null
	}
	if (!ALLOWED.has(url.protocol)) return null
	if (url.protocol !== 'mailto:' && url.hostname === '') return null
	return url.href
}
