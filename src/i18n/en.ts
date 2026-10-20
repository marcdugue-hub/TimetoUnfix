/**
 * English dictionary. It defines the keys: `fr.ts` is typed against it, so a key missing there
 * is a compile error. Text that belongs to the interface lives here and nowhere else: the
 * document and the file hold none.
 */
export const en = {
	'board.label': 'unFIX board',
	'toolbar.open': 'Open',
	'toolbar.save': 'Save',
	'toolbar.palette': 'Shapes',
	'toolbar.nonOverlap': 'Bases do not overlap',
	'toolbar.on': 'on',
	'toolbar.off': 'off',
	'toolbar.language': 'Language',
	'kind.base': 'Base',
	'kind.turf': 'Turf',
	'kind.crewBar': 'Crew bar',
	'kind.postIt': 'Post-it',
	'text.toolbar': 'Text formatting',
	'text.bold': 'Bold',
	'text.italic': 'Italic',
	'text.underline': 'Underline',
	'text.h1': 'Heading 1',
	'text.h2': 'Heading 2',
	'text.h3': 'Heading 3',
	'text.bullet': 'Bullet list',
	'text.link': 'Link',
	'text.linkAddress': 'Link address',
	'text.alignLeft': 'Align left',
	'text.alignCenter': 'Center',
	'text.alignRight': 'Align right',
	'error.fileFormatTooNew': 'This file was written by a newer version of the application.',
	'error.invalidFile': 'This file is not a valid document.',
} as const

export type Key = keyof typeof en
