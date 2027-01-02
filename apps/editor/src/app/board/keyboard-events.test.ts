import { describe, expect, it } from 'vitest'
import { boardOwnsKeyEvent, type KeyTarget, pageKeyOwner } from './keyboard-events'

/** The board itself: the SVG, or anything else that is not a control of the page. */
const board: KeyTarget = { tagName: 'svg' }

/** A target inside one of the page's own controls, as `Element.closest` finds it. */
function inside(selector: string): KeyTarget {
	return { tagName: 'DIV', closest: (s) => (s === selector ? {} : null) }
}

const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']

/** The controls of the page that keep their own keys. */
const CONTROLS = ['button', '[role="menuitemradio"]', '[role="dialog"]', '[data-text-ui]']

describe('The keys the board owns', () => {
	it('the_board_owns_the_select_all_and_arrow_keys', () => {
		// Select all, with the accelerator key of the platform, on the board and nowhere in
		// particular (no target at all is the window).
		expect(boardOwnsKeyEvent(board, 'a', true)).toBe(true)
		expect(boardOwnsKeyEvent(null, 'a', true)).toBe(true)
		for (const key of ARROWS) {
			expect(boardOwnsKeyEvent(board, key, false), key).toBe(true)
			expect(boardOwnsKeyEvent(null, key, false), key).toBe(true)
		}

		// A text field or an editable element outside the board keeps its keys.
		for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT', 'input', 'textarea'])
			expect(boardOwnsKeyEvent({ tagName }, 'a', true), tagName).toBe(false)
		for (const key of [...ARROWS, 'a']) {
			expect(boardOwnsKeyEvent({ tagName: 'DIV', isContentEditable: true }, key, true), key).toBe(
				false,
			)
		}

		// A control of the page that has its own keys keeps them: a button, a menu entry, a
		// dialog, the text toolbar and the link field (a `data-text-ui` control).
		for (const selector of CONTROLS) {
			for (const key of [...ARROWS, 'a']) {
				expect(boardOwnsKeyEvent(inside(selector), key, true), `${selector} ${key}`).toBe(false)
			}
		}

		// It never owns another key.
		for (const [key, accel] of [
			['a', false],
			['s', true],
			['z', true],
			['d', true],
			['Enter', false],
			['Escape', false],
			['Backspace', false],
		] as const)
			expect(boardOwnsKeyEvent(board, key, accel), key).toBe(false)
	})
})

/** A target that has all the given selectors among its ancestors (itself included). */
function within(...selectors: string[]): KeyTarget {
	return { tagName: 'BUTTON', closest: (s) => (selectors.includes(s) ? {} : null) }
}

describe('The cards dialog is docked and leaves the board usable', () => {
	it('The arrows nudge the selection with the focus on a thumbnail', () => {
		// A thumbnail is a button inside the cards dialog and is not a tab.
		const thumbnail = within('button', '.cards-dialog')
		for (const key of ARROWS) {
			expect(boardOwnsKeyEvent(thumbnail, key, false), key).toBe(true)
		}
		expect(boardOwnsKeyEvent(thumbnail, 'a', true)).toBe(true)
		// Still not another key.
		expect(boardOwnsKeyEvent(thumbnail, 'Enter', false)).toBe(false)
	})

	it('The arrows of a tab stay the tab’s', () => {
		const tab = within('button', '[role="tab"]', '.cards-dialog')
		for (const key of ARROWS) {
			expect(boardOwnsKeyEvent(tab, key, false), key).toBe(false)
		}
	})

	it('A button outside the dialog keeps the arrows', () => {
		for (const selectors of [
			['button'],
			['button', '[role="dialog"]'],
			['[role="menuitemradio"]'],
		]) {
			for (const key of ARROWS) {
				expect(boardOwnsKeyEvent(within(...selectors), key, false), `${selectors} ${key}`).toBe(
					false,
				)
			}
		}
	})
})

describe('Page Up and Page Down change the page', () => {
	it('The keys belong to the page on the board, the window and a button of the page', () => {
		expect(pageKeyOwner(null)).toBe(true)
		expect(pageKeyOwner(board)).toBe(true)
		expect(pageKeyOwner({ tagName: 'BODY' })).toBe(true)
		// A button of the top bar or of the palette, and the page control itself.
		expect(pageKeyOwner(within('button'))).toBe(true)
		expect(pageKeyOwner(within('button', '[data-page-control]'))).toBe(true)
	})

	it('The keys stay in a text field, an editable element, the badge field and the page list', () => {
		for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT', 'input', 'textarea', 'select'])
			expect(pageKeyOwner({ tagName }), tagName).toBe(false)
		expect(pageKeyOwner({ tagName: 'DIV', isContentEditable: true })).toBe(false)
		expect(pageKeyOwner(within('[data-badge-field]'))).toBe(false)
		expect(pageKeyOwner(within('button', '[data-page-list]'))).toBe(false)
		expect(pageKeyOwner(inside('[data-page-list]'))).toBe(false)
	})
})

describe('The panel leaves the board usable', () => {
	it('The keys of the board work with the focus in the panel', () => {
		// A button of the Presentation panel (Rename, Move up, Move down, Present, close) leaves the
		// arrows and Cmd/Ctrl+A to the board, as a thumbnail of the cards dialog does.
		const button = within('button', '.presentation-panel')
		for (const key of ARROWS) {
			expect(boardOwnsKeyEvent(button, key, false), key).toBe(true)
		}
		expect(boardOwnsKeyEvent(button, 'a', true)).toBe(true)
		expect(boardOwnsKeyEvent(button, 'Enter', false)).toBe(false)
		// The radios of the Transition choice keep their arrows: they are inputs.
		const radio: KeyTarget = {
			tagName: 'INPUT',
			closest: (s) => (s === '.presentation-panel' ? {} : null),
		}
		for (const key of ARROWS) expect(boardOwnsKeyEvent(radio, key, false), key).toBe(false)
	})
})
