import { describe, expect, it } from 'vitest'
import { LABELS, labelsFor, localeTag } from './labels'

describe('labelsFor', () => {
	it('is French for fr, whatever the region or the case', () => {
		for (const locale of ['fr', 'fr-FR', 'fr-CA', 'FR', 'fr-be'])
			expect(labelsFor(locale), locale).toBe(LABELS.fr)
	})

	it('is English for anything else', () => {
		for (const locale of ['en', 'en-US', 'de', 'de-DE', 'es', 'fra', 'frx', 'f', '', 'zh-Hans'])
			expect(labelsFor(locale), locale).toBe(LABELS.en)
	})

	it('writes the entries the spec names in French', () => {
		expect(LABELS.fr).toMatchObject({
			file: 'Fichier',
			edit: 'Édition',
			open: 'Ouvrir…',
			save: 'Enregistrer',
			saveAs: 'Enregistrer sous…',
			undo: 'Annuler',
			redo: 'Rétablir',
			duplicate: 'Dupliquer',
			group: 'Grouper',
			ungroup: 'Dégrouper',
		})
	})

	it('has the same keys in both languages, none empty', () => {
		expect(Object.keys(LABELS.fr).sort()).toEqual(Object.keys(LABELS.en).sort())
		for (const [language, table] of Object.entries(LABELS))
			for (const [key, value] of Object.entries(table))
				expect(value.trim(), `${language}: ${key}`).not.toBe('')
	})

	it('differs between the languages for the entries that are not the same word', () => {
		for (const key of [
			'file',
			'edit',
			'new',
			'open',
			'save',
			'saveAs',
			'undo',
			'redo',
			'duplicate',
			'group',
			'ungroup',
		] as const)
			expect(LABELS.fr[key], key).not.toBe(LABELS.en[key])
	})
})

describe('The File menu starts a new document', () => {
	it('The French File menu names New', () => {
		expect(LABELS.fr.new).toBe('Nouveau')
	})

	it('The English File menu names New', () => {
		expect(LABELS.en.new).toBe('New')
	})
})

describe('The Edit menu names Select All', () => {
	it('writes Select All in both languages', () => {
		expect(LABELS.en.selectAll).toBe('Select All')
		expect(LABELS.fr.selectAll).toBe('Tout sélectionner')
	})
})

describe('localeTag', () => {
	it('keeps a language tag', () => {
		for (const tag of ['fr', 'fr-FR', 'en-US', 'de', 'zh-Hans-CN', 'es-419', 'fil'])
			expect(localeTag(tag), tag).toBe(tag)
	})

	it('turns anything else into en', () => {
		for (const bad of [
			'',
			'f',
			'fr FR',
			'fr;--evil',
			'--ttufx-locale=fr',
			'fr-',
			'-fr',
			'a'.repeat(40),
			'fr-FR-extra-long-subtag-chain-that-goes-on',
			'français',
			undefined,
			null,
			5,
		])
			expect(localeTag(bad), String(bad)).toBe('en')
	})
})
