/**
 * The keys the board takes, and the controls of the page that keep their own (design D3 of
 * `keyboard-edit`). Next to `clipboard-events.ts`, for the same reason: the rule needs no browser,
 * so it is a pure function with a Vitest test, and the gateway only relays.
 */

/** The part of an event target that decides whether the board owns a key. */
export interface KeyTarget {
	/** The tag name of the target, in any case. */
	tagName?: string
	/** The target is editable (a `contenteditable` element or inside one). */
	isContentEditable?: boolean
	/** The nearest ancestor of the target (or the target itself) that matches a CSS selector. */
	closest?(selector: string): unknown
}

/** The elements that hold text: select all is their own command. */
const EDITABLE = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/** The controls of the page that have their own keys: a button, a menu entry, a menu, the text
 * toolbar or the link field (`[data-text-ui]`), and a dialog. */
export const KEY_CONTROLS = [
	'button',
	'[role="menuitemradio"]',
	'[role="dialog"]',
	'[data-text-ui]',
] as const

/** The cards dialog, which no longer silences the board (spec `unfix-cards`): its controls other
 * than the tabs leave the arrows and Cmd/Ctrl+A to the board. */
const CARDS_DIALOG = '.cards-dialog'
/** The Presentation panel, which leaves the board usable as the cards dialog does (change
 * `presentation-sequence`, design D8): its buttons leave the arrows and Cmd/Ctrl+A to the board. */
const PRESENTATION_PANEL = '.presentation-panel'
/** The tabs of the cards dialog keep the arrows. */
const TAB = '[role="tab"]'

/** The four arrow keys, lowercased: the gateway relays `event.key` in lowercase. */
const ARROWS = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown'])

/**
 * The two families of keys this change gives the board: Cmd/Ctrl+A, with the accelerator key of
 * the platform, and the four arrows. Nothing else: every other key of the board is handled before
 * this rule, or belongs to the page.
 */
export function isBoardKey(key: string, accel: boolean): boolean {
	return (accel && key.toLowerCase() === 'a') || ARROWS.has(key.toLowerCase())
}

/**
 * True when a key the board takes is the board's: on the board, and not in a text field, an
 * editable element or one of the page's own controls. A key that is not one of the two families is
 * never the board's. `null` is the window itself, which the board owns.
 */
export function boardOwnsKeyEvent(target: KeyTarget | null, key: string, accel: boolean): boolean {
	if (!isBoardKey(key, accel)) return false
	if (!target) return true
	if (target.isContentEditable) return false
	if (EDITABLE.has((target.tagName ?? '').toUpperCase())) return false
	const inside = (selector: string) => target.closest?.(selector) != null
	// A thumbnail, the deck button or the close button of the cards dialog is transparent for
	// these two families; a tab keeps the arrows.
	if (inside(CARDS_DIALOG) && !inside(TAB)) return true
	// A button or a row of the Presentation panel is transparent for them too; its radios and its
	// rename field are inputs, which keep them (above).
	if (inside(PRESENTATION_PANEL)) return true
	return !KEY_CONTROLS.some(inside)
}

/** The number field of a badge and the page list, which keep Page Up and Page Down. */
const PAGE_KEY_KEEPERS = ['[data-badge-field]', '[data-page-list]'] as const

/**
 * True when Page Up and Page Down belong to the page, which then changes page (change `pages-ui`,
 * design D6): on the window, the board and a button of the page (the page control included); not in
 * a text field, an editable element, the number field of a badge or inside the page list, which
 * keep them. `null` is the window itself.
 */
export function pageKeyOwner(target: KeyTarget | null): boolean {
	if (!target) return true
	if (target.isContentEditable) return false
	if (EDITABLE.has((target.tagName ?? '').toUpperCase())) return false
	return !PAGE_KEY_KEEPERS.some((selector) => target.closest?.(selector) != null)
}
