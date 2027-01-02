/**
 * The keys the page acts on itself, or blocks the browser default of (change `help-dialog`,
 * design D4). One table, executed by the gateway on every key press, so that the keys the Help
 * dialog documents and the keys the handler really applies cannot drift apart. The core stays the
 * authority for every other key: it keeps receiving `keyDown`.
 */

/** The commands the page handles itself; the rest of the board's keys belong to the core. */
export type KeyCommand =
	| 'new'
	| 'open'
	| 'save'
	| 'saveAs'
	| 'export'
	| 'undo'
	| 'redo'
	| 'duplicate'
	| 'group'
	| 'ungroup'
	| 'lock'
	| 'selectAll'
	| 'previousPage'
	| 'nextPage'
	| 'bringToFront'
	| 'bringForward'
	| 'sendBackward'
	| 'sendToBack'
	| 'contextMenu'
	| 'present'
	| 'handTool'
	| 'selectTool'
	| 'zoomIn'
	| 'zoomOut'
	| 'zoomReset'
	| 'fitContent'
	| 'fitSelection'

/** The two families of keyboards the interface names: macOS and the others. */
export type Platform = 'darwin' | 'other'

/** One way of pressing a command. A flag that is absent is false. */
export interface KeyBinding {
	/** The key, lowercased, as `KeyboardEvent.key` gives it. */
	key: string
	/**
	 * The physical key, lowercased, as `KeyboardEvent.code` gives it, matched instead of `key`;
	 * `key` is then the character the Help dialog names.
	 */
	code?: string
	/**
	 * Other characters and other physical keys that press the same binding, lowercased: they are
	 * not documented apart (the zoom keys, design D1), so the Help dialog keeps one row, one
	 * alternative, per binding.
	 */
	also?: { keys?: readonly string[]; codes?: readonly string[] }
	/** The binding matches the character typed (`key`), whatever Shift or Alt the layout needs. */
	typed?: true
	/** The accelerator key of the platform (Cmd on macOS, Ctrl elsewhere). */
	accel?: boolean
	shift?: boolean
	/** Shift is ignored, pressed or not (a US keyboard types `+` with it, an AZERTY one `0`). */
	anyShift?: true
	alt?: boolean
	/** The physical Control key, whatever the platform. */
	ctrl?: boolean
	/** The platforms the binding applies to; every platform when absent. */
	platform?: Platform
}

export interface CommandBinding {
	command: KeyCommand
	keys: readonly KeyBinding[]
}

/** A key press, as the gateway reads it from the event. */
export interface KeyPress {
	key: string
	/** The physical key, as `KeyboardEvent.code` gives it. */
	code?: string
	accel?: boolean
	shift?: boolean
	alt?: boolean
	ctrl?: boolean
}

/**
 * Every command the page decides itself, with the combinations that reach it. Redo takes
 * Shift and the accelerator with Z everywhere, and Control and Y elsewhere as well (the core also
 * accepts Control and Y on macOS, but the dialog does not document it there, design D10).
 */
export const KEY_BINDINGS: readonly CommandBinding[] = [
	{ command: 'new', keys: [{ key: 'n', accel: true }] },
	{ command: 'open', keys: [{ key: 'o', accel: true }] },
	{ command: 'save', keys: [{ key: 's', accel: true }] },
	{ command: 'saveAs', keys: [{ key: 's', accel: true, shift: true }] },
	{ command: 'export', keys: [{ key: 'x', accel: true, shift: true }] },
	{ command: 'undo', keys: [{ key: 'z', accel: true }] },
	{
		command: 'redo',
		keys: [
			{ key: 'z', accel: true, shift: true },
			{ key: 'y', accel: true, ctrl: true, platform: 'other' },
		],
	},
	{ command: 'duplicate', keys: [{ key: 'd', accel: true }] },
	{ command: 'group', keys: [{ key: 'g', accel: true }] },
	{ command: 'ungroup', keys: [{ key: 'g', accel: true, shift: true }] },
	// The lock of the selection (change `shape-lock`, design D3 and D7): a toggle.
	{ command: 'lock', keys: [{ key: 'l', accel: true, shift: true }] },
	{ command: 'selectAll', keys: [{ key: 'a', accel: true }] },
	// The page keys (change `pages-ui`, design D6): no modifier. Naming `accel` and `ctrl` false
	// makes the match refuse Cmd and Ctrl; Shift and Alt are refused when absent.
	{ command: 'previousPage', keys: [{ key: 'pageup', accel: false, ctrl: false }] },
	{ command: 'nextPage', keys: [{ key: 'pagedown', accel: false, ctrl: false }] },
	// The free stack (change `stacking-order`, design D7). The two step commands read the physical
	// bracket keys with Alt, whatever they type (Option+] types ‘ on macOS); they come before the
	// two end commands, which read the character typed, whatever Shift or Alt the layout needs (the
	// French layouts), so that Alt and the key that types ] on a US layout brings forward.
	{ command: 'bringForward', keys: [{ key: ']', code: 'bracketright', alt: true, accel: false }] },
	{ command: 'sendBackward', keys: [{ key: '[', code: 'bracketleft', alt: true, accel: false }] },
	{ command: 'bringToFront', keys: [{ key: ']', typed: true }] },
	{ command: 'sendToBack', keys: [{ key: '[', typed: true }] },
	{ command: 'contextMenu', keys: [{ key: 'f10', shift: true }, { key: 'contextmenu' }] },
	// The presentation (change `presentation-mode`, design D2): Cmd+Enter on macOS, Ctrl+Enter
	// elsewhere, with no Shift and no Alt. The gateway matches it before the core, which would open
	// the selected shape on Enter whatever the modifiers.
	{ command: 'present', keys: [{ key: 'enter', accel: true }] },
	// The Hand tool and the way back to the selection tool (change `hand-tool`, design D2): no
	// modifier, like the page keys; Cmd/Ctrl+H and Cmd/Ctrl+V keep their system and paste roles.
	{ command: 'handTool', keys: [{ key: 'h', accel: false, ctrl: false }] },
	{ command: 'selectTool', keys: [{ key: 'v', accel: false, ctrl: false }] },
	// The zoom keys (change `zoom-shortcuts-fit`, design D1): the accelerator with =, - and 0, Shift
	// ignored. The Help dialog shows the one key; the others press the same binding, so that any
	// layout reaches it (+ typed or on the numpad, the physical keys under a layout that types
	// another character).
	{
		command: 'zoomIn',
		keys: [
			{
				key: '=',
				accel: true,
				anyShift: true,
				also: { keys: ['+'], codes: ['equal', 'numpadadd'] },
			},
		],
	},
	{
		command: 'zoomOut',
		keys: [{ key: '-', accel: true, anyShift: true, also: { codes: ['minus', 'numpadsubtract'] } }],
	},
	{
		command: 'zoomReset',
		keys: [{ key: '0', accel: true, anyShift: true, also: { codes: ['digit0', 'numpad0'] } }],
	},
	// The fit keys (design D1): Shift and the physical keys 1 and 2, whatever they type (an AZERTY
	// keyboard types & and é there), with no accelerator and no Alt.
	{
		command: 'fitContent',
		keys: [{ key: '1', code: 'digit1', shift: true, accel: false, ctrl: false }],
	},
	{
		command: 'fitSelection',
		keys: [{ key: '2', code: 'digit2', shift: true, accel: false, ctrl: false }],
	},
]

/**
 * True when a binding describes a key press. Shift and Alt must be as the binding says (absent is
 * false); the accelerator and the physical Control key are only checked when the binding names
 * them, because on Windows and Linux they are the same physical key. A `code` binding reads the
 * physical key instead of the character. A `typed` binding reads the character and lets the
 * layout need Shift and Alt; it refuses the accelerator, except Ctrl with Alt on Windows and Linux,
 * which is AltGr there (design D7).
 */
function matches(binding: KeyBinding, press: KeyPress, platform: Platform): boolean {
	if (binding.code !== undefined) {
		if (binding.code !== (press.code ?? '').toLowerCase()) return false
	} else if (binding.key !== press.key.toLowerCase()) {
		const typed = binding.also?.keys?.includes(press.key.toLowerCase()) ?? false
		const physical = binding.also?.codes?.includes((press.code ?? '').toLowerCase()) ?? false
		if (!typed && !physical) return false
	}
	if (binding.typed) {
		const altGr = platform === 'other' && press.ctrl === true && press.alt === true
		return !(press.accel ?? false) || altGr
	}
	if (!binding.anyShift && (binding.shift ?? false) !== (press.shift ?? false)) return false
	if ((binding.alt ?? false) !== (press.alt ?? false)) return false
	if (binding.accel !== undefined && binding.accel !== (press.accel ?? false)) return false
	if (binding.ctrl !== undefined && binding.ctrl !== (press.ctrl ?? false)) return false
	return true
}

/** The command of a key press on a platform, or `null` when the page has none. */
export function commandFor(press: KeyPress, platform: Platform): KeyCommand | null {
	for (const { command, keys } of KEY_BINDINGS) {
		for (const binding of keys) {
			if (binding.platform && binding.platform !== platform) continue
			if (matches(binding, press, platform)) return command
		}
	}
	return null
}

/** The platform of the session, the one the interface names: macOS by its user agent. */
export function platformNow(): Platform {
	return /Mac/i.test(navigator.platform) ? 'darwin' : 'other'
}

/**
 * What a key does while a presentation runs (change `presentation-mode`, design D6): move through
 * the slides, turn the highlighter on or off, erase its strokes, or end the presentation.
 */
export type PresentationAction =
	| 'next'
	| 'previous'
	| 'first'
	| 'last'
	| 'highlighter'
	| 'erase'
	| 'exit'

/**
 * The keys of an action. `key` is the token the Help dialog names (`KeyboardEvent.key` lowercased,
 * `space` for the space bar); `code`, when present, is the physical key matched instead, so that
 * every layout gives the letter.
 */
export interface PresentationKeys {
	action: PresentationAction
	keys: readonly { key: string; code?: string }[]
}

/**
 * The one table of the keys of a presentation, read by the presentation and by the Help dialog
 * (design D13), in the order of the Help rows. Every key is pressed with no modifier.
 */
export const PRESENTATION_KEYS: readonly PresentationKeys[] = [
	{
		action: 'next',
		keys: [{ key: 'arrowright' }, { key: 'arrowdown' }, { key: 'pagedown' }, { key: 'space' }],
	},
	{
		action: 'previous',
		keys: [{ key: 'arrowleft' }, { key: 'arrowup' }, { key: 'pageup' }, { key: 'backspace' }],
	},
	{ action: 'first', keys: [{ key: 'home' }] },
	{ action: 'last', keys: [{ key: 'end' }] },
	{ action: 'highlighter', keys: [{ key: 'h', code: 'keyh' }] },
	{ action: 'erase', keys: [{ key: 'e', code: 'keye' }] },
	{ action: 'exit', keys: [{ key: 'escape' }] },
]

/** The action of a key press during a presentation, or `null` for a key that has none. */
export function presentationAction(press: KeyPress): PresentationAction | null {
	if (press.accel || press.shift || press.alt || press.ctrl) return null
	const key = press.key === ' ' ? 'space' : press.key.toLowerCase()
	const code = (press.code ?? '').toLowerCase()
	for (const { action, keys } of PRESENTATION_KEYS) {
		for (const binding of keys) {
			if (binding.code !== undefined ? binding.code === code : binding.key === key) return action
		}
	}
	return null
}
