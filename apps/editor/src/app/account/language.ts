import type { Language } from '../../i18n'

/**
 * The language of the screens that come before any document (change `owner-auth`, design D8):
 * the browser's, French when it starts with `fr`, English otherwise.
 */
export function screenLanguage(browser: string | undefined): Language {
	return browser?.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}
