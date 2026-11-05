import { describe, expect, it } from 'vitest'
import { LABELS, labelsFor, languageFor, localeTag, menuLanguage } from './labels'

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

describe('The words of the Language submenu', () => {
	it('names the submenu in both languages', () => {
		expect(LABELS.en).toMatchObject({ view: 'View', language: 'Language' })
		expect(LABELS.fr).toMatchObject({ view: 'Affichage', language: 'Langue' })
	})

	it('does not translate the names of the two languages: they are not in the tables', () => {
		for (const table of Object.values(LABELS))
			expect(Object.values(table)).not.toContain('Français')
		for (const table of Object.values(LABELS)) expect(Object.values(table)).not.toContain('English')
	})
})

describe('The words of the export', () => {
	it('names the menu entry and the native dialog in both languages', () => {
		expect(LABELS.en).toMatchObject({
			export: 'Export',
			svgImage: 'SVG image',
			pngImage: 'PNG image',
		})
		expect(LABELS.fr).toMatchObject({
			export: 'Exporter',
			svgImage: 'Image SVG',
			pngImage: 'Image PNG',
		})
	})
})

describe('The words of the dialogs about unsaved work', () => {
	it('asks the question in both languages', () => {
		expect(LABELS.en.saveQuestion).toBe('Do you want to save the changes?')
		expect(LABELS.fr.saveQuestion).toBe('Voulez-vous enregistrer les modifications ?')
	})

	it('offers the three answers in both languages', () => {
		expect(LABELS.en.save).toBe('Save')
		expect(LABELS.fr.save).toBe('Enregistrer')
		expect(LABELS.en.dontSave).toBe("Don't Save")
		expect(LABELS.fr.dontSave).toBe('Ne pas enregistrer')
		expect(LABELS.en.cancel).toBe('Cancel')
		expect(LABELS.fr.cancel).toBe('Annuler')
	})

	it('refuses a file another window holds, acknowledged with OK in both languages', () => {
		expect(LABELS.en.fileInUse).toBe('This file is open in another window.')
		expect(LABELS.fr.fileInUse).toBe('Ce fichier est ouvert dans une autre fenêtre.')
		expect(LABELS.en.acknowledge).toBe('OK')
		expect(LABELS.fr.acknowledge).toBe('OK')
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

describe('The words of the recent menu', () => {
	it('names the submenu and its clear entry in both languages', () => {
		expect(LABELS.en.openRecent).toBe('Open Recent')
		expect(LABELS.fr.openRecent).toBe('Ouvrir un fichier récent')
		expect(LABELS.en.clearRecent).toBe('Clear menu')
		expect(LABELS.fr.clearRecent).toBe('Effacer le menu')
	})

	it('says why a file cannot be read in both languages', () => {
		expect(LABELS.en.fileMissing).toBe('This file no longer exists.')
		expect(LABELS.fr.fileMissing).toBe("Ce fichier n'existe plus.")
		expect(LABELS.en.fileUnreadable).toBe('This file could not be opened.')
		expect(LABELS.fr.fileUnreadable).toBe("Ce fichier n'a pas pu être ouvert.")
	})

	it('acknowledges both messages with OK in both languages', () => {
		expect(LABELS.en.acknowledge).toBe('OK')
		expect(LABELS.fr.acknowledge).toBe('OK')
	})
})

describe('menuLanguage', () => {
	it('follows the language the document of the focused window records', () => {
		expect(menuLanguage('fr-FR', 'en')).toBe('en')
		expect(menuLanguage('fr-FR', 'fr')).toBe('fr')
		expect(menuLanguage('de-DE', 'fr')).toBe('fr')
		expect(menuLanguage('en-US', 'en')).toBe('en')
	})

	it('falls back to the host when the document records no language', () => {
		for (const none of [null, undefined]) {
			expect(menuLanguage('fr-FR', none), String(none)).toBe('fr')
			expect(menuLanguage('fr-CA', none), String(none)).toBe('fr')
			expect(menuLanguage('de-DE', none), String(none)).toBe('en')
			expect(menuLanguage('en-US', none), String(none)).toBe('en')
		}
	})

	it('ignores a value that is not one of the two codes', () => {
		for (const bad of ['de', '', 'FR', 'en-US', ' fr', 'fr ', 'français', 'EN']) {
			expect(menuLanguage('fr-FR', bad), bad).toBe('fr')
			expect(menuLanguage('de-DE', bad), bad).toBe('en')
		}
	})
})

describe('languageFor', () => {
	it('is the rule of the page, whatever the region', () => {
		expect(languageFor('fr')).toBe('fr')
		expect(languageFor('fr-CA')).toBe('fr')
		expect(languageFor('FR-be')).toBe('fr')
		for (const locale of ['en-US', 'de-DE', 'es-FR', 'frr', '']) {
			expect(languageFor(locale), locale).toBe('en')
		}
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
