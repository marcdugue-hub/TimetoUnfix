import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { detectLanguage, dictionaries, type Key, translate } from './index'

/** The name keys of the definitions, read from the table the core compiles. */
function definitionNameKeys(): string[] {
	const source = readFileSync(
		join(__dirname, '../../crates/board-model/src/definitions.rs'),
		'utf8',
	)
	const production = source.split('#[cfg(test)]')[0] ?? ''
	return [...production.matchAll(/name_key:\s*"([^"]+)"/g)].map((m) => m[1] ?? '')
}

describe('Dictionaries', () => {
	it('gives French exactly the keys of English', () => {
		expect(Object.keys(dictionaries.fr).sort()).toEqual(Object.keys(dictionaries.en).sort())
	})

	it('has no empty value', () => {
		for (const [language, dictionary] of Object.entries(dictionaries)) {
			for (const [key, value] of Object.entries(dictionary)) {
				expect(value.trim(), `${language}: ${key}`).not.toBe('')
			}
		}
	})

	it('holds the name of every defined kind in both languages', () => {
		const keys = definitionNameKeys()
		expect(keys.length).toBeGreaterThanOrEqual(3)
		for (const key of keys) {
			expect(dictionaries.en, key).toHaveProperty([key])
			expect(dictionaries.fr, key).toHaveProperty([key])
		}
	})

	it('keeps the unFIX terms in English', () => {
		expect(dictionaries.fr['kind.base']).toBe('Base')
		expect(dictionaries.fr['kind.turf']).toBe('Turf')
		expect(dictionaries.fr['kind.crewBar']).toContain('Crew')
		expect(dictionaries.fr['kind.crewBar']).not.toBe(dictionaries.en['kind.crewBar'])
	})
})

describe('The text controls', () => {
	const keys = Object.keys(dictionaries.en).filter((k) => k.startsWith('text.')) as Key[]

	it('has a label for every button and for the link field', () => {
		const expected = [
			'bold',
			'italic',
			'underline',
			'h1',
			'h2',
			'h3',
			'bullet',
			'link',
			'linkAddress',
			'alignLeft',
			'alignCenter',
			'alignRight',
			'toolbar',
		].map((name) => `text.${name}`)
		expect([...keys].sort()).toEqual(expected.sort())
	})

	it('has them in French as well as in English, and French differs', () => {
		for (const key of keys) {
			expect(dictionaries.fr[key], key).toBeTruthy()
			expect(dictionaries.fr[key], key).not.toBe(dictionaries.en[key])
		}
	})

	it('names the Post-it the same in both languages', () => {
		expect(dictionaries.fr['kind.postIt']).toBe('Post-it')
		expect(dictionaries.en['kind.postIt']).toBe('Post-it')
	})
})

describe('Locale detection', () => {
	it.each(['fr', 'fr-CA', 'fr-FR', 'FR-be'])('gives French for %s', (locale) => {
		expect(detectLanguage(locale)).toBe('fr')
	})

	it.each(['de-DE', 'en-US', 'en', 'frr', 'es-FR', ''])('gives English for "%s"', (locale) => {
		expect(detectLanguage(locale)).toBe('en')
	})
})

describe('Lookup', () => {
	it('translates by language', () => {
		expect(translate('en', 'toolbar.save')).toBe(dictionaries.en['toolbar.save'])
		expect(translate('fr', 'toolbar.save')).toBe(dictionaries.fr['toolbar.save'])
		expect(translate('fr', 'toolbar.save')).not.toBe(translate('en', 'toolbar.save'))
	})

	it('falls back to English for a missing key, and never shows a key', () => {
		const partial = { en: { 'toolbar.save': 'Save' }, fr: {} }
		expect(translate('fr', 'toolbar.save' as Key, partial)).toBe('Save')
	})
})
