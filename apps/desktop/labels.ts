/**
 * The words of the application menu, in the two languages of the page. The tables are repeated
 * from the page's dictionaries on purpose: `apps/desktop/` never imports `apps/editor/src/` (`apps/editor/src/layering.test.ts`)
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
	/** The name of the filter of the save dialog of a PDF export. */
	pdfDocument: string
	/** The title and the confirm button of the folder chooser of an export of all pages. */
	exportAll: string
	exportAllButton: string
	/** The title and the confirm button of the folder chooser of the agent skill (`agent-skill`). */
	skillChooser: string
	skillChooserButton: string
	/** The question before replacing an installed agent skill; `{path}` is its folder. */
	skillReplace: string
	skillReplaceDetail: string
	replace: string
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
	/** The two entries of the View menu that change the page (change `pages-ui`). */
	previousPage: string
	nextPage: string
	/** The two entries of the View menu that start the presentation (change `presentation-mode`). */
	present: string
	presentFromHere: string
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
		pdfDocument: 'PDF document',
		exportAll: 'Export all pages',
		exportAllButton: 'Export',
		skillChooser: 'Copy the agent skill',
		skillChooserButton: 'Copy',
		skillReplace: 'Replace the agent skill?',
		skillReplaceDetail: '{path} already exists. Its files will be replaced.',
		replace: 'Replace',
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
		previousPage: 'Previous page',
		nextPage: 'Next page',
		present: 'Present',
		presentFromHere: 'Present from here',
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
		pdfDocument: 'Document PDF',
		exportAll: 'Exporter toutes les pages',
		exportAllButton: 'Exporter',
		skillChooser: 'Copier le skill pour agent',
		skillChooserButton: 'Copier',
		skillReplace: 'Remplacer le skill pour agent ?',
		skillReplaceDetail: '{path} existe déjà. Ses fichiers seront remplacés.',
		replace: 'Remplacer',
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
		previousPage: 'Page précédente',
		nextPage: 'Page suivante',
		present: 'Présenter',
		presentFromHere: "Présenter à partir d'ici",
		toggleDevTools: 'Outils de développement',
		window: 'Fenêtre',
		minimize: 'Réduire',
		zoom: 'Agrandir',
		help: 'Aide',
	},
}

/** The two languages of the application menu: the same two codes as the page (`apps/editor/src/i18n/`). */
export type MenuLanguage = 'en' | 'fr'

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
