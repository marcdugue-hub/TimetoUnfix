import type { Key } from '../i18n'

/**
 * The command lists of the top bar (changes `top-bar-split` and `top-bar-tidy`, spec `icon-toolbar`,
 * designs D3 and D1). One ordered list per group, so that the bar maps over it: a later command
 * joins its list and the group follows without being redesigned. The seven switches are a third
 * list, held by the panel that the one button of the Display group unfolds. The page is the only
 * reader; nothing here reaches the core, the document or the shell.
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

/** A switch of the settings panel: one drawing per state, exposed as `aria-checked`. */
export interface BehaviorSwitch {
	id: string
	label: Key
	iconOn: string
	iconOff: string
}

/** The one button of the Display group, which unfolds the panel of the switches. */
export interface BehaviorButton {
	id: string
	label: Key
	icon: string
}

/**
 * The commands that act on the document, at the top left, from left to right, then Help at the far
 * right (change `top-bar-tidy`, design D2). The commands of the later changes join this list before
 * Help, in their own order.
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
	// The Export command (change `export`, design D11); the later commands join after it. The Import
	// image command is no longer here: it is a button of the palette (change `palette-order`).
	{ id: 'export-button', label: 'toolbar.export', icon: 'ui-export' },
	// The Templates command (change `insert-page-template`, design D6): shown only on an online
	// board joined by a signed-in owner, never in the template editor.
	{ id: 'templates-button', label: 'toolbar.templates', icon: 'ui-templates' },
	// The Help command closes the group (change `top-bar-tidy`, design D2).
	{ id: 'help-button', label: 'toolbar.help', icon: 'ui-help' },
]

/**
 * The seven document switches, from left to right in the settings panel: the four rule switches,
 * the grid, the snap and the guides. The language is not here: it is chosen in the View menu and in
 * the Properties dialog (change `language-menu`).
 */
export const BEHAVIOR_SWITCHES: readonly BehaviorSwitch[] = [
	{
		id: 'non-overlap-switch',
		label: 'toolbar.nonOverlap',
		iconOn: 'ui-base-rule-on',
		iconOff: 'ui-base-rule-off',
	},
	{
		id: 'member-resize-switch',
		label: 'toolbar.memberNonOverlap',
		iconOn: 'ui-member-rule-on',
		iconOff: 'ui-member-rule-off',
	},
	{
		id: 'scale-members-switch',
		label: 'toolbar.scaleMembers',
		iconOn: 'ui-scale-members-on',
		iconOff: 'ui-scale-members-off',
	},
	{
		id: 'shadows-switch',
		label: 'toolbar.shadows',
		iconOn: 'ui-shadows-on',
		iconOff: 'ui-shadows-off',
	},
	{
		id: 'grid-toggle',
		label: 'toolbar.grid',
		iconOn: 'ui-grid-on',
		iconOff: 'ui-grid-off',
	},
	{
		id: 'snap-toggle',
		label: 'toolbar.snap',
		iconOn: 'ui-snap-on',
		iconOff: 'ui-snap-off',
	},
	{
		id: 'guides-toggle',
		label: 'toolbar.guides',
		iconOn: 'ui-guides-on',
		iconOff: 'ui-guides-off',
	},
]

/**
 * The Agent skill button, first of the Display group (change `agent-skill`, design D8): it opens
 * the Agent skill dialog in the desktop app and is disabled in the web build.
 */
export const AGENT_SKILL_BUTTON: BehaviorButton = {
	id: 'agent-skill-button',
	label: 'toolbar.agentSkill',
	icon: 'ui-agent-skill',
}

/**
 * The Presentation button of the Display group, before the settings button (change
 * `presentation-sequence`, design D10): it opens and closes the Presentation panel.
 */
export const PRESENTATION_BUTTON: BehaviorButton = {
	id: 'presentation-button',
	label: 'toolbar.presentation',
	icon: 'ui-presentation',
}

/**
 * The Share command (change `guest-links`, design D7): in the Display group after Presentation
 * (change `online-top-bar`, design D3), only on the online board of a signed-in owner.
 */
export const SHARE_COMMAND: FileCommand = {
	id: 'share-button',
	label: 'toolbar.share',
	icon: 'ui-share',
}

/**
 * The Lead the workshop toggle of the Display group (change `online-top-bar`, design D2): only on
 * the online board of a signed-in owner, after Share and before the settings button.
 */
export const LEAD_BUTTON: BehaviorButton = {
	id: 'lead-button',
	label: 'facilitation.lead',
	icon: 'ui-lead',
}

/** The settings button of the Display group (change `top-bar-tidy`, design D1). */
export const BEHAVIOR_BUTTON: BehaviorButton = {
	id: 'behavior-button',
	label: 'toolbar.behavior',
	icon: 'ui-behavior-settings',
}
