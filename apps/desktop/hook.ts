/** The address the editor is loaded from. The host name is fixed; only the page is served. */
export const APP_ORIGIN = 'app://ttufx'

/**
 * The page's test hook (`window.__e2e`) is switched on by the query `?e2e=1`. The shell adds that
 * query only to an unpackaged app whose launch asks for it, so a release cannot become a test
 * build by an environment variable or an argument.
 */
export function hookAllowed(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
	return !isPackaged && env.TTUFX_E2E === '1'
}

export function startUrl(hook: boolean): string {
	return `${APP_ORIGIN}/index.html${hook ? '?e2e=1' : ''}`
}

/** The View menu with the developer tools exists in an unpackaged app only, never in a release. */
export function devToolsAllowed(isPackaged: boolean): boolean {
	return !isPackaged
}
