/**
 * The words of the application menu, in the two languages of the page. The tables are repeated
 * from the page's dictionaries on purpose: `electron/` never imports `src/` (`src/layering.test.ts`)
 * and the menu is the shell's, not the page's. The rule that picks a table is the page's rule:
 * French for a document that records French, English otherwise (`menuLanguage`).
 */
export interface MenuLabels {
	about: string
	hide: string
	hideOthers: string
	showAll: string
	quit: string
	file: string
	new: string
	open: string
	/** The submenu of the recent files (spec `document-file`, `i18n`). */
	openRecent: string
	clearRecent: string
	/** The title and the filter of the Import image dialog (spec `i18n`, `desktop-shell`). */
	importImage: string
	images: string
	save: string
	saveAs: string
	/** The entry of the Export command, also the title of its native save dialog (spec `i18n`). */
	export: string
	/** The names of the two filters of the export dialog. */
	svgImage: string
	pngImage: string
	close: string
	/** The words of the dialogs about unsaved work (spec `i18n`, design D10). */
	saveQuestion: string
	dontSave: string
	cancel: string
	fileInUse: string
	/** The messages about a file the application is handed and cannot read (spec `desktop-shell`). */
	fileMissing: string
	fileUnreadable: string
	acknowledge: string
	edit: string
	undo: string
	redo: string
	cut: string
	copy: string
	paste: string
	selectAll: string
	duplicate: string
	group: string
	ungroup: string
	view: string
	/** The Language submenu of the View menu; the two languages themselves are named in their own words. */
	language: string
	toggleDevTools: string
	window: string
	minimize: string
	zoom: string
	help: string
}

export const LABELS: Record<'en' | 'fr', MenuLabels> = {
	en: {
		about: 'About',
		hide: 'Hide',
		hideOthers: 'Hide Others',
		showAll: 'Show All',
		quit: 'Quit',
		file: 'File',
		new: 'New',
		open: 'Open...',
		openRecent: 'Open Recent',
		clearRecent: 'Clear menu',
		importImage: 'Import image',
		images: 'Images',
		save: 'Save',
		saveAs: 'Save As...',
		export: 'Export',
		svgImage: 'SVG image',
		pngImage: 'PNG image',
		close: 'Close Window',
		saveQuestion: 'Do you want to save the changes?',
		dontSave: "Don't Save",
		cancel: 'Cancel',
		fileInUse: 'This file is open in another window.',
		fileMissing: 'This file no longer exists.',
		fileUnreadable: 'This file could not be opened.',
		acknowledge: 'OK',
		edit: 'Edit',
		undo: 'Undo',
		redo: 'Redo',
		cut: 'Cut',
		copy: 'Copy',
		paste: 'Paste',
		selectAll: 'Select All',
		duplicate: 'Duplicate',
		group: 'Group',
		ungroup: 'Ungroup',
		view: 'View',
		language: 'Language',
		toggleDevTools: 'Toggle Developer Tools',
		window: 'Window',
		minimize: 'Minimize',
		zoom: 'Zoom',
		help: 'Help',
	},
	fr: {
		about: 'À propos de',
		hide: 'Masquer',
		hideOthers: 'Masquer les autres',
		showAll: 'Tout afficher',
		quit: 'Quitter',
		file: 'Fichier',
		new: 'Nouveau',
		open: 'Ouvrir…',
		openRecent: 'Ouvrir un fichier récent',
		clearRecent: 'Effacer le menu',
		importImage: 'Importer une image',
		images: 'Images',
		save: 'Enregistrer',
		saveAs: 'Enregistrer sous…',
		export: 'Exporter',
		svgImage: 'Image SVG',
		pngImage: 'Image PNG',
		close: 'Fermer la fenêtre',
		saveQuestion: 'Voulez-vous enregistrer les modifications ?',
		dontSave: 'Ne pas enregistrer',
		cancel: 'Annuler',
		fileInUse: 'Ce fichier est ouvert dans une autre fenêtre.',
		fileMissing: "Ce fichier n'existe plus.",
		fileUnreadable: "Ce fichier n'a pas pu être ouvert.",
		acknowledge: 'OK',
		edit: 'Édition',
		undo: 'Annuler',
		redo: 'Rétablir',
		cut: 'Couper',
		copy: 'Copier',
		paste: 'Coller',
		selectAll: 'Tout sélectionner',
		duplicate: 'Dupliquer',
		group: 'Grouper',
		ungroup: 'Dégrouper',
		view: 'Affichage',
		language: 'Langue',
		toggleDevTools: 'Outils de développement',
		window: 'Fenêtre',
		minimize: 'Réduire',
		zoom: 'Agrandir',
		help: 'Aide',
	},
}

/** The two languages of the application menu: the same two codes as the page (`src/i18n/`). */
export type MenuLanguage = 'en' | 'fr'

/** The menu's words for a locale: French for `fr` and `fr-*`, English for anything else. */
export function labelsFor(locale: string): MenuLabels {
	return LABELS[languageFor(locale)]
}

/**
 * The rule that picks a language for a locale tag: French for `fr` and `fr-*`, English otherwise.
 * Kept for `labelsFor` only: no locale chooses the language of a window any more (spec `i18n`).
 */
export function languageFor(locale: string): MenuLanguage {
	return /^fr(-|$)/i.test(locale) ? 'fr' : 'en'
}

/**
 * The language of the application menu and of the dialogs of the shell (spec `desktop-shell`,
 * "The menu follows the language of the document of the focused window, English by default"): the
 * language that the document of the focused window records when it is French, English otherwise.
 * A document that records none, a value that is not one of the two codes, and the application with
 * no window (`null`, macOS) are English, whatever the locale of the host.
 */
export function menuLanguage(documentLanguage: string | null | undefined): MenuLanguage {
	return documentLanguage === 'fr' ? 'fr' : 'en'
}

/** A BCP 47 language tag, short and plain; anything else is `en`. */
export function localeTag(value: unknown): string {
	return typeof value === 'string' &&
		value.length <= 35 &&
		/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,4}$/.test(value)
		? value
		: 'en'
}
