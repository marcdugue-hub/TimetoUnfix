import { describe, expect, it } from 'vitest'
import { LABELS, menuLanguage } from './labels'

describe('LABELS', () => {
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

describe('The View menu changes the page', () => {
	it('› The French View menu names the page entries (and the English one)', () => {
		expect(LABELS.en).toMatchObject({ previousPage: 'Previous page', nextPage: 'Next page' })
		expect(LABELS.fr).toMatchObject({ previousPage: 'Page précédente', nextPage: 'Page suivante' })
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

describe('Exporting all pages uses the native folder chooser of the shell', () => {
	it('› the title and the confirm button of the folder chooser in both languages', () => {
		expect(LABELS.en).toMatchObject({ exportAll: 'Export all pages', exportAllButton: 'Export' })
		expect(LABELS.fr).toMatchObject({
			exportAll: 'Exporter toutes les pages',
			exportAllButton: 'Exporter',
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
		expect(menuLanguage('en')).toBe('en')
		expect(menuLanguage('fr')).toBe('fr')
	})

	it('is English when the document records no language, and with no window at all', () => {
		for (const none of [null, undefined]) expect(menuLanguage(none), String(none)).toBe('en')
	})

	it('ignores a value that is not one of the two codes, whatever the host locale', () => {
		for (const bad of ['de', '', 'FR', 'fr-FR', 'fr-CA', 'en-US', ' fr', 'fr ', 'français', 'EN']) {
			expect(menuLanguage(bad), bad).toBe('en')
		}
	})
})

describe('The View menu starts the presentation', () => {
	it('The French View menu names the presentation entries', () => {
		expect(LABELS.en).toMatchObject({ present: 'Present', presentFromHere: 'Present from here' })
		expect(LABELS.fr).toMatchObject({
			present: 'Présenter',
			presentFromHere: "Présenter à partir d'ici",
		})
	})
})

describe('A PDF is printed by the shell from the pages the page built', () => {
	it('Desktop: the French save dialog of a PDF', () => {
		expect(LABELS.en).toMatchObject({ export: 'Export', pdfDocument: 'PDF document' })
		expect(LABELS.fr).toMatchObject({ export: 'Exporter', pdfDocument: 'Document PDF' })
	})
})
