import type { Key } from '../i18n'

/**
 * The two command lists of the top bar (change `top-bar-split`, spec `icon-toolbar`, design D3).
 * One ordered list per group, so that the bar maps over it: a later command joins its list and the
 * group follows without being redesigned. The page is the only reader; nothing here reaches the
 * core, the document or the shell.
 */

/** A command of the File group: one button, one pictogram, one name. */
export interface FileCommand {
	/** The `data-testid` of its button. */
	id: string
	/** The key of its accessible name and of its tooltip. */
	label: Key
	/** The pictogram it draws. */
	icon: string
}

/** The language control, first in the Display group: it opens a menu, it is not a switch. */
export interface LanguageCommand {
	kind: 'language'
	id: string
	label: Key
	icon: string
}

/** A switch of the Display group: one drawing per state, exposed as `aria-checked`. */
export interface DisplaySwitch {
	kind: 'switch'
	id: string
	label: Key
	iconOn: string
	iconOff: string
}

/** A plain button of the Display group: one drawing, one command, no state. */
export interface DisplayButton {
	kind: 'button'
	id: string
	label: Key
	icon: string
}

export type DisplayCommand = LanguageCommand | DisplaySwitch | DisplayButton

/**
 * The commands that act on the document, at the top left, from left to right. The commands of the
 * later changes join this list after Save, in their own order.
 */
export const FILE_COMMANDS: readonly FileCommand[] = [
	{ id: 'new-button', label: 'toolbar.new', icon: 'ui-new' },
	{ id: 'open-button', label: 'toolbar.open', icon: 'ui-open' },
	{ id: 'save-button', label: 'toolbar.save', icon: 'ui-save' },
	// The Save As command (change `save-as-button`, design D1) runs the command of Cmd/Ctrl+Shift+S.
	{ id: 'save-as-button', label: 'toolbar.saveAs', icon: 'ui-save-as' },
	// The Properties command (change `document-properties`, design D8) opens the dialog of the
	// document's title, author and description; the later commands join after it.
	{ id: 'properties-button', label: 'toolbar.properties', icon: 'ui-properties' },
	// The Import image command (change `image-import`, design D10).
	{ id: 'import-image-button', label: 'toolbar.importImage', icon: 'ui-import-image' },
	// The Export command (change `export`, design D11); the later commands join after it.
	{ id: 'export-button', label: 'toolbar.export', icon: 'ui-export' },
]

/**
 * The language control and the seven document switches, at the top right, from left to right. The
 * language control comes first, then the four rule switches, the grid, the snap and the guides.
 */
export const DISPLAY_COMMANDS: readonly DisplayCommand[] = [
	{
		kind: 'language',
		id: 'language-button',
		label: 'toolbar.language',
		icon: 'ui-language',
	},
	{
		kind: 'switch',
		id: 'non-overlap-switch',
		label: 'toolbar.nonOverlap',
		iconOn: 'ui-base-rule-on',
		iconOff: 'ui-base-rule-off',
	},
	{
		kind: 'switch',
		id: 'member-resize-switch',
		label: 'toolbar.memberNonOverlap',
		iconOn: 'ui-member-rule-on',
		iconOff: 'ui-member-rule-off',
	},
	{
		kind: 'switch',
		id: 'scale-members-switch',
		label: 'toolbar.scaleMembers',
		iconOn: 'ui-scale-members-on',
		iconOff: 'ui-scale-members-off',
	},
	{
		kind: 'switch',
		id: 'shadows-switch',
		label: 'toolbar.shadows',
		iconOn: 'ui-shadows-on',
		iconOff: 'ui-shadows-off',
	},
	{
		kind: 'switch',
		id: 'grid-toggle',
		label: 'toolbar.grid',
		iconOn: 'ui-grid-on',
		iconOff: 'ui-grid-off',
	},
	{
		kind: 'switch',
		id: 'snap-toggle',
		label: 'toolbar.snap',
		iconOn: 'ui-snap-on',
		iconOff: 'ui-snap-off',
	},
	{
		kind: 'switch',
		id: 'guides-toggle',
		label: 'toolbar.guides',
		iconOn: 'ui-guides-on',
		iconOff: 'ui-guides-off',
	},
	// The Help command closes the group (change `help-dialog`, design D7).
	{ kind: 'button', id: 'help-button', label: 'toolbar.help', icon: 'ui-help' },
]
