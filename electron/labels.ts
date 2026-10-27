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

/** The menu's words for a locale: French for `fr` and `fr-*`, English for anything else. */
export function labelsFor(locale: string): MenuLabels {
	return /^fr(-|$)/i.test(locale) ? LABELS.fr : LABELS.en
}

/** A BCP 47 language tag, short and plain; anything else is `en`. */
export function localeTag(value: unknown): string {
	return typeof value === 'string' &&
		value.length <= 35 &&
		/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,4}$/.test(value)
		? value
		: 'en'
}
