import { describe, expect, it } from 'vitest'
import { type Key, type Language, translate } from '../../i18n'
import { pathHint } from './path-hint'

/** The translation function of a language. */
const tOf = (language: Language) => (key: Key) => translate(language, key)

describe('A reminder of the path shortcuts is shown while a path is edited', () => {
	it('The reminder appears with the path handles', () => {
		expect(pathHint(tOf('en'), 'other')).toBe(
			'Alt-click the line: add a point · Alt-Shift-click a point: remove it',
		)
	})

	it('The reminder names Option on macOS', () => {
		expect(pathHint(tOf('en'), 'darwin')).toBe(
			'Option-click the line: add a point · Option-Shift-click a point: remove it',
		)
	})

	it('The reminder is translated', () => {
		expect(pathHint(tOf('fr'), 'other')).toBe(
			'Alt-clic sur la ligne : ajouter un point · Alt-Maj-clic sur un point : le retirer',
		)
	})

	it('The reminder names Option and Maj in French on macOS', () => {
		expect(pathHint(tOf('fr'), 'darwin')).toBe(
			'Option-clic sur la ligne : ajouter un point · Option-Maj-clic sur un point : le retirer',
		)
	})
})
