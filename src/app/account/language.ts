import type { Language } from '../../i18n'

/** The language of the screens that come before any document (change `owner-auth`, design D8). */
export function screenLanguage(_browser: string | undefined): Language {
	throw new Error('not implemented')
}
