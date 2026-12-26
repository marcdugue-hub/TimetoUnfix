import { describe, expect, it } from 'vitest'
import { dictionaries, type Language } from '../../i18n'

/** A word of a dictionary by a key that may not exist yet (the read gives `undefined` then). */
const word = (language: Language, key: string): string | undefined =>
	(dictionaries[language] as Record<string, string>)[key]

describe('The More menu is written in the language of the browser', () => {
	it('The menu speaks French in a French browser', () => {
		expect(word('fr', 'documents.more')).toBe('Plus')
		expect(word('en', 'documents.more')).toBe('More')
		expect(word('fr', 'documents.moreFor')?.replace('{title}', 'Plan')).toBe(
			"Plus d'actions pour Plan",
		)
		expect(word('en', 'documents.moreFor')?.replace('{title}', 'Plan')).toBe(
			'More actions for Plan',
		)
		const actions = [
			'documents.rename',
			'documents.duplicate',
			'documents.share',
			'versions.button',
			'documents.download',
			'documents.delete',
		]
		expect(actions.map((key) => word('fr', key))).toEqual([
			'Renommer',
			'Dupliquer',
			'Partager',
			'Versions',
			'Télécharger',
			'Supprimer',
		])
	})
})
