/**
 * The words of the application menu, in the two languages of the page. The tables are repeated
 * from the page's dictionaries on purpose: `electron/` never imports `src/` (`src/layering.test.ts`)
 * and the menu is the shell's, not the page's. The rule that picks a table is the page's rule
 * (`detectLanguage`): French for `fr` and `fr-*`, English otherwise.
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
	save: string
	saveAs: string
	close: string
	/** The words of the dialogs about unsaved work (spec `i18n`, design D10). */
	saveQuestion: string
	dontSave: string
	cancel: string
	fileInUse: string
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
		save: 'Save',
		saveAs: 'Save As...',
		close: 'Close Window',
		saveQuestion: 'Do you want to save the changes?',
		dontSave: "Don't Save",
		cancel: 'Cancel',
		fileInUse: 'This file is open in another window.',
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
		save: 'Enregistrer',
		saveAs: 'Enregistrer sous…',
		close: 'Fermer la fenêtre',
		saveQuestion: 'Voulez-vous enregistrer les modifications ?',
		dontSave: 'Ne pas enregistrer',
		cancel: 'Annuler',
		fileInUse: 'Ce fichier est ouvert dans une autre fenêtre.',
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
 * The rule that picks a language, the page's rule (`detectLanguage`): French for `fr` and
 * `fr-*`, English otherwise.
 */
export function languageFor(locale: string): MenuLanguage {
	return /^fr(-|$)/i.test(locale) ? 'fr' : 'en'
}

/**
 * The language of the application menu (spec `desktop-shell`, "The menu follows the language of
 * the document of the focused window"): the language that the document of the focused window
 * records when it records one, and the locale of the host otherwise. A value that is not one of
 * the two codes is not a language.
 */
export function menuLanguage(
	hostLocale: string,
	documentLanguage: string | null | undefined,
): MenuLanguage {
	if (documentLanguage === 'en' || documentLanguage === 'fr') return documentLanguage
	return languageFor(hostLocale)
}

/** A BCP 47 language tag, short and plain; anything else is `en`. */
export function localeTag(value: unknown): string {
	return typeof value === 'string' &&
		value.length <= 35 &&
		/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,4}$/.test(value)
		? value
		: 'en'
}
