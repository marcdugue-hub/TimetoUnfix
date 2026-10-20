/**
 * The pictograms the interface itself uses, besides the ones the definitions name: the file
 * commands, the language control, the two switches in their two states and the Post-it tile.
 * Each key is the file stem of a pictogram in `assets/pictos/` (unfix-shapes-icon-toolbar,
 * design D5). The keys of the kinds come from their definitions and are not listed here.
 */
export const UI_ICON_KEYS = [
	'ui-open',
	'ui-save',
	'ui-language',
	'ui-base-rule-on',
	'ui-base-rule-off',
	'ui-member-rule-on',
	'ui-member-rule-off',
	'note',
] as const

export type UiIconKey = (typeof UI_ICON_KEYS)[number]
