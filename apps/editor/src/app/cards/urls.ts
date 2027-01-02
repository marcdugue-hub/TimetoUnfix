import type { Card, CardLanguage } from './catalog'

/**
 * The addresses of the official card pictures (change `unfix-cards`, design D6). One eager glob
 * of `assets/cards/**\/*.png` with `?url`: it maps a path to the address Vite emits (the hashed
 * file in `temp/dist/assets/` for the build, the file itself in dev). The module holds strings only and
 * is imported with `import()` the first time the cards dialog opens, so the main chunk holds
 * neither this table nor a picture, and the page requests no card before then.
 */
const URLS = import.meta.glob('../../../../../assets/cards/**/*.png', {
	eager: true,
	query: '?url',
	import: 'default',
}) as Record<string, string>

/** The language of the picture shown for a card: the asked one, or English when it has no file. */
export function pictureLanguage(card: Card, language: CardLanguage): CardLanguage {
	return card[language] ? language : 'en'
}

/** The address of the picture of a card in a language, with the English fallback. */
export function cardUrl(deck: string, card: Card, language: CardLanguage): string | undefined {
	const used = pictureLanguage(card, language)
	return URLS[`../../../../../assets/cards/${used}/${deck}/${card.file}`]
}
