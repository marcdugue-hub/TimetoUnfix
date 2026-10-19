import type { Key } from './en'

/** French dictionary. The unFIX terms (Base, Crew, Turf, Post-it) stay in English. */
export const fr: Record<Key, string> = {
	'board.label': 'Tableau unFIX',
	'toolbar.open': 'Ouvrir',
	'toolbar.save': 'Enregistrer',
	'toolbar.palette': 'Formes',
	'toolbar.nonOverlap': 'Les Bases ne se chevauchent pas',
	'toolbar.on': 'activé',
	'toolbar.off': 'désactivé',
	'toolbar.language': 'Langue',
	'kind.base': 'Base',
	'kind.turf': 'Turf',
	'kind.crewBar': 'Barre Crew',
	'kind.postIt': 'Post-it',
	'error.fileFormatTooNew': "Ce fichier a été écrit par une version plus récente de l'application.",
	'error.invalidFile': "Ce fichier n'est pas un document valide.",
}
