import type { Key } from '../../i18n'
import {
	type KeyCommand,
	type Platform,
	PRESENTATION_KEYS,
	type PresentationAction,
} from '../board/key-bindings'

/**
 * The one table of the Shortcuts tab (change `help-dialog`, design D4). The dialog maps over it,
 * and `shortcuts.test.ts` checks that every row is labelled in both languages and that the keys of
 * the commands the page handles are the bindings the gateway really applies. Nothing here reaches
 * the board, the document or the shell.
 */

/**
 * A key of a combination: the accelerator is `mod` (Cmd on macOS, Ctrl elsewhere), the physical
 * Control key is `control`, the mouse gestures are `click`, `drag`, `wheel`, `doubleclick` and
 * `middledrag` (a drag with the middle button), and
 * any other token is a letter or a digit written on its key.
 */
export type Token = string

/** An alternative that only applies to one family of keyboards (redo has an extra one elsewhere). */
export interface ScopedAlternative {
	tokens: readonly Token[]
	platform: Platform
}

/** One way of pressing a command: a list of tokens, or the same with a platform. */
export type Alternative = readonly Token[] | ScopedAlternative

export interface Shortcut {
	/** The `data-testid` suffix of its row. */
	id: string
	/** The command of `key-bindings.ts` it documents, when the page handles it. */
	command?: KeyCommand
	/** The key of its label in the dictionaries. */
	label: Key
	/** Every way of pressing it, in the order the dialog shows them. */
	keys: readonly Alternative[]
}

export interface ShortcutGroup {
	id: string
	label: Key
	shortcuts: readonly Shortcut[]
}

const isScoped = (alternative: Alternative): alternative is ScopedAlternative =>
	!Array.isArray(alternative)

const scopeOf = (alternative: Alternative): Platform | undefined =>
	isScoped(alternative) ? alternative.platform : undefined

const tokensOf = (alternative: Alternative): readonly Token[] =>
	isScoped(alternative) ? alternative.tokens : alternative

/** The alternatives that apply to a platform, in the order of the table. */
export function alternativesFor(
	keys: readonly Alternative[],
	platform: Platform,
): readonly (readonly Token[])[] {
	return keys.filter((alternative) => (scopeOf(alternative) ?? platform) === platform).map(tokensOf)
}

const KEY_NAMES: Record<string, string> = {
	shift: 'Shift',
	alt: 'Alt',
	control: 'Control',
	escape: 'Escape',
	enter: 'Enter',
	delete: 'Delete',
	backspace: 'Backspace',
	arrowleft: 'Left',
	arrowright: 'Right',
	arrowup: 'Up',
	arrowdown: 'Down',
	click: 'Click',
	drag: 'Drag',
	wheel: 'Wheel',
	middledrag: 'Middle drag',
	doubleclick: 'Double click',
	pageup: 'Page Up',
	pagedown: 'Page Down',
	space: 'Space',
	home: 'Home',
	end: 'End',
	rightclick: 'Right click',
	contextmenu: 'Menu',
}

/** The name the tab writes for one token: the accelerator follows the platform, the rest is fixed. */
function tokenName(token: Token, platform: Platform): string {
	if (token === 'mod') return platform === 'darwin' ? 'Cmd' : 'Ctrl'
	return KEY_NAMES[token] ?? token.toUpperCase()
}

/** The keys of a row as the tab writes them: tokens joined by `+`, alternatives by a comma. */
export function renderKeys(keys: readonly Alternative[], platform: Platform): string {
	return alternativesFor(keys, platform)
		.map((tokens) => tokens.map((token) => tokenName(token, platform)).join('+'))
		.join(', ')
}

const ARROWS: readonly Alternative[] = [['arrowleft'], ['arrowright'], ['arrowup'], ['arrowdown']]

const SHIFT_ARROWS: readonly Alternative[] = [
	['shift', 'arrowleft'],
	['shift', 'arrowright'],
	['shift', 'arrowup'],
	['shift', 'arrowdown'],
]

/** The row of each action of a presentation: its id and its label (change `presentation-mode`). */
const PRESENTATION_ROWS: Record<PresentationAction, { id: string; label: Key }> = {
	next: { id: 'next-slide', label: 'help.shortcut.nextSlide' },
	previous: { id: 'previous-slide', label: 'help.shortcut.previousSlide' },
	first: { id: 'first-slide', label: 'help.shortcut.firstSlide' },
	last: { id: 'last-slide', label: 'help.shortcut.lastSlide' },
	highlighter: { id: 'highlighter', label: 'help.shortcut.highlighter' },
	erase: { id: 'erase-highlights', label: 'help.shortcut.eraseHighlights' },
	exit: { id: 'end-presentation', label: 'help.shortcut.endPresentation' },
}

/**
 * The rows of the keys of a presentation, built from the table the presentation applies
 * (design D13), so that the dialog cannot drift from it. A click also goes to the next slide.
 */
const presentationRows: readonly Shortcut[] = PRESENTATION_KEYS.map(({ action, keys }) => ({
	...PRESENTATION_ROWS[action],
	keys: [...keys.map((k) => [k.key]), ...(action === 'next' ? [['click']] : [])],
}))

/** The commands of the editor, in ten groups, in the order of the requirement. */
export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
	{
		id: 'selection',
		label: 'help.group.selection',
		shortcuts: [
			{ id: 'select', label: 'help.shortcut.select', keys: [['click']] },
			{
				id: 'add-to-selection',
				label: 'help.shortcut.addToSelection',
				keys: [['shift', 'click']],
			},
			{
				id: 'rectangle-selection',
				label: 'help.shortcut.rectangleSelection',
				keys: [['drag']],
			},
			{ id: 'lasso-selection', label: 'help.shortcut.lassoSelection', keys: [['control', 'drag']] },
			{
				id: 'duplicate-by-drag',
				label: 'help.shortcut.duplicateByDrag',
				keys: [['alt', 'drag']],
			},
			{
				id: 'select-all',
				command: 'selectAll',
				label: 'help.shortcut.selectAll',
				keys: [['mod', 'a']],
			},
			{ id: 'group', command: 'group', label: 'help.shortcut.group', keys: [['mod', 'g']] },
			{
				id: 'ungroup',
				command: 'ungroup',
				label: 'help.shortcut.ungroup',
				keys: [['shift', 'mod', 'g']],
			},
			{ id: 'lock', command: 'lock', label: 'help.shortcut.lock', keys: [['shift', 'mod', 'l']] },
			{ id: 'delete', label: 'help.shortcut.delete', keys: [['delete'], ['backspace']] },
			{ id: 'cancel-drag', label: 'help.shortcut.cancelDrag', keys: [['escape']] },
		],
	},
	{
		id: 'camera',
		label: 'help.group.camera',
		shortcuts: [
			{ id: 'pan', label: 'help.shortcut.pan', keys: [['wheel']] },
			{ id: 'zoom', label: 'help.shortcut.zoom', keys: [['control', 'wheel']] },
			// The navigation modes, the temporary Hand and the middle pan (change `mouse-wheel-zoom`).
			{ id: 'zoom-mouse', label: 'help.shortcut.zoomMouse', keys: [['wheel']] },
			{ id: 'navigation', label: 'help.shortcut.navigation', keys: [['click']] },
			{ id: 'hand-pan', label: 'help.shortcut.handPan', keys: [['space', 'drag']] },
			{ id: 'middle-pan', label: 'help.shortcut.middlePan', keys: [['middledrag']] },
			// The zoom and the fit (change `zoom-shortcuts-fit`, design D6): the keys of the five
			// bindings of `key-bindings.ts`; zoom in shows `=` only, `+` presses it too.
			{ id: 'zoom-in', command: 'zoomIn', label: 'help.shortcut.zoomIn', keys: [['mod', '=']] },
			{ id: 'zoom-out', command: 'zoomOut', label: 'help.shortcut.zoomOut', keys: [['mod', '-']] },
			{
				id: 'zoom-reset',
				command: 'zoomReset',
				label: 'help.shortcut.zoomReset',
				keys: [['mod', '0']],
			},
			{
				id: 'fit-content',
				command: 'fitContent',
				label: 'help.shortcut.fitContent',
				keys: [['shift', '1']],
			},
			{
				id: 'fit-selection',
				command: 'fitSelection',
				label: 'help.shortcut.fitSelection',
				keys: [['shift', '2']],
			},
			// The permanent Hand and the way back (change `hand-tool`, design D2): the keys of the
			// `handTool` and `selectTool` bindings.
			{ id: 'hand-tool', command: 'handTool', label: 'help.shortcut.handTool', keys: [['h']] },
			{
				id: 'select-tool',
				command: 'selectTool',
				label: 'help.shortcut.selectTool',
				keys: [['v']],
			},
		],
	},
	{
		id: 'pages',
		label: 'help.group.pages',
		shortcuts: [
			{
				id: 'previous-page',
				command: 'previousPage',
				label: 'help.shortcut.previousPage',
				keys: [['pageup']],
			},
			{
				id: 'next-page',
				command: 'nextPage',
				label: 'help.shortcut.nextPage',
				keys: [['pagedown']],
			},
		],
	},
	{
		id: 'presentation',
		label: 'help.group.presentation',
		shortcuts: [
			{
				id: 'present',
				command: 'present',
				label: 'help.shortcut.present',
				keys: [['mod', 'enter']],
			},
			...presentationRows,
		],
	},
	{
		id: 'history',
		label: 'help.group.history',
		shortcuts: [
			{ id: 'undo', command: 'undo', label: 'help.shortcut.undo', keys: [['mod', 'z']] },
			{
				id: 'redo',
				command: 'redo',
				label: 'help.shortcut.redo',
				keys: [['shift', 'mod', 'z'], { tokens: ['mod', 'y'], platform: 'other' }],
			},
		],
	},
	{
		id: 'clipboard',
		label: 'help.group.clipboard',
		shortcuts: [
			{ id: 'cut', label: 'help.shortcut.cut', keys: [['mod', 'x']] },
			{ id: 'copy', label: 'help.shortcut.copy', keys: [['mod', 'c']] },
			{ id: 'paste', label: 'help.shortcut.paste', keys: [['mod', 'v']] },
			{
				id: 'duplicate',
				command: 'duplicate',
				label: 'help.shortcut.duplicate',
				keys: [['mod', 'd']],
			},
		],
	},
	{
		id: 'move',
		label: 'help.group.move',
		shortcuts: [
			{ id: 'move-one-step', label: 'help.shortcut.moveOneStep', keys: ARROWS },
			{ id: 'move-ten-steps', label: 'help.shortcut.moveTenSteps', keys: SHIFT_ARROWS },
		],
	},
	{
		// The free stack (change `stacking-order`, design D11): the four commands and the keys that
		// open the context menu, written the same on every system.
		id: 'arrange',
		label: 'help.group.arrange',
		shortcuts: [
			{
				id: 'bring-to-front',
				command: 'bringToFront',
				label: 'arrange.bringToFront',
				keys: [[']']],
			},
			{
				id: 'bring-forward',
				command: 'bringForward',
				label: 'arrange.bringForward',
				keys: [['alt', ']']],
			},
			{
				id: 'send-backward',
				command: 'sendBackward',
				label: 'arrange.sendBackward',
				keys: [['alt', '[']],
			},
			{ id: 'send-to-back', command: 'sendToBack', label: 'arrange.sendToBack', keys: [['[']] },
			{
				id: 'context-menu',
				command: 'contextMenu',
				label: 'help.shortcut.contextMenu',
				keys: [['rightclick'], ['shift', 'f10'], ['contextmenu']],
			},
		],
	},
	{
		id: 'text',
		label: 'help.group.text',
		shortcuts: [
			{
				id: 'edit-text',
				label: 'help.shortcut.editText',
				keys: [['doubleclick'], ['enter']],
			},
			{ id: 'bold', label: 'text.bold', keys: [['mod', 'b']] },
			{ id: 'italic', label: 'text.italic', keys: [['mod', 'i']] },
			{ id: 'underline', label: 'text.underline', keys: [['mod', 'u']] },
			{ id: 'heading-1', label: 'text.h1', keys: [['mod', 'alt', '1']] },
			{ id: 'heading-2', label: 'text.h2', keys: [['mod', 'alt', '2']] },
			{ id: 'heading-3', label: 'text.h3', keys: [['mod', 'alt', '3']] },
			{ id: 'bullet-list', label: 'text.bullet', keys: [['mod', 'shift', '8']] },
			{ id: 'align-left', label: 'text.alignLeft', keys: [['mod', 'shift', 'l']] },
			{ id: 'align-center', label: 'text.alignCenter', keys: [['mod', 'shift', 'e']] },
			{ id: 'align-right', label: 'text.alignRight', keys: [['mod', 'shift', 'r']] },
			{ id: 'finish-editing', label: 'help.shortcut.finishEditing', keys: [['escape']] },
		],
	},
	{
		id: 'files',
		label: 'help.group.files',
		shortcuts: [
			{ id: 'new', command: 'new', label: 'toolbar.new', keys: [['mod', 'n']] },
			{ id: 'open', command: 'open', label: 'toolbar.open', keys: [['mod', 'o']] },
			{ id: 'save', command: 'save', label: 'toolbar.save', keys: [['mod', 's']] },
			{
				id: 'save-as',
				command: 'saveAs',
				label: 'help.shortcut.saveAs',
				keys: [['shift', 'mod', 's']],
			},
			{
				id: 'export',
				command: 'export',
				label: 'help.shortcut.export',
				keys: [['shift', 'mod', 'x']],
			},
		],
	},
]
