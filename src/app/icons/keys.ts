/**
 * The pictograms the interface itself uses, besides the ones the definitions name: the file
 * commands, the language control, the seven switches in their two states, the zoom controls, the
 * Post-it tile, the star of the Annotations tile and of the star toolbar, the minus and plus of the
 * badge toolbar, the buttons of the avatar toolbar, the three vertical alignments of a label and
 * the eight commands of the composition palette, the chevron of the page control and the "..." of
 * its rows.
 * Each key is the file stem of a pictogram in `assets/pictos/` (unfix-shapes-icon-toolbar,
 * design D5). The keys of the kinds come from their definitions and are not listed here.
 */
export const UI_ICON_KEYS = [
	'ui-new',
	'ui-laser',
	'ui-open',
	'ui-save',
	'ui-save-as',
	'ui-base-rule-on',
	'ui-base-rule-off',
	'ui-member-rule-on',
	'ui-member-rule-off',
	'ui-scale-members-on',
	'ui-scale-members-off',
	'ui-shadows-on',
	'ui-shadows-off',
	'ui-grid-on',
	'ui-grid-off',
	'ui-snap-on',
	'ui-snap-off',
	'ui-guides-on',
	'ui-guides-off',
	'ui-help',
	'ui-behavior-settings',
	'ui-presentation',
	'ui-arrow-up',
	'ui-arrow-down',
	'ui-pencil',
	'note',
	'star',
	'ui-badge-minus',
	'ui-badge-plus',
	'ui-role-member',
	'ui-role-lead',
	'ui-avatar-name',
	'ui-avatar-delete',
	'ui-text-font',
	'ui-text-valign-top',
	'ui-text-valign-middle',
	'ui-text-valign-bottom',
	'ui-text-strike',
	'ui-zoom-out',
	'ui-zoom-in',
	'ui-compose-same-width',
	'ui-compose-same-height',
	'ui-compose-align-left',
	'ui-compose-align-center',
	'ui-compose-align-right',
	'ui-compose-align-top',
	'ui-compose-align-middle',
	'ui-compose-align-bottom',
	'ui-compose-group',
	'ui-compose-ungroup',
	'ui-text-box-reset',
	'ui-marker-reduce',
	'ui-marker-enlarge',
	'ui-chevron-down',
	'ui-ellipsis',
] as const

export type UiIconKey = (typeof UI_ICON_KEYS)[number]
