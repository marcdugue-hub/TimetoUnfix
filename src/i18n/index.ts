import { en, type Key } from './en'
import { fr } from './fr'

export type { Key }

export type Language = 'en' | 'fr'

export const dictionaries: Record<Language, Record<Key, string>> = { en, fr }

/** Languages in the order of the language control, each named in its own language. */
export const LANGUAGES: readonly { code: Language; name: string }[] = [
	{ code: 'en', name: 'English' },
	{ code: 'fr', name: 'Français' },
]

/** French for a French locale whatever the region (`fr`, `fr-CA`), English for anything else. */
export function detectLanguage(locale: string): Language {
	return /^fr(-|$)/i.test(locale) ? 'fr' : 'en'
}

/** The two codes a document records; anything else is not a language (spec `document-file`). */
export function isLanguage(value: unknown): value is Language {
	return value === 'en' || value === 'fr'
}

/** The text of a key in a language, falling back to English; never the key itself. */
export function translate(
	language: Language,
	key: Key,
	source: Record<Language, Partial<Record<Key, string>>> = dictionaries,
): string {
	return source[language][key] ?? source.en[key] ?? en[key]
}
