import { describe, expect, it } from 'vitest'
import {
	ACTIONS,
	actionKey,
	canDelete,
	canMoveDown,
	canMoveUp,
	dropIndex,
	dropSlot,
	type ListFocus,
	listKey,
	openFocus,
	stepTarget,
} from './navigation'

/**
 * The pure rules of the page list (change `pages-ui`, design D2, D4, D5, D6): the focus moves of
 * the list and of the menu of actions, the enabled actions, the neighbour page of Page Up and Page
 * Down, and the drop index of a drag. The component only reads them.
 */

const pages = [
	{ id: 'a', name: 'A' },
	{ id: 'b', name: 'B' },
	{ id: 'c', name: 'C' },
]

const row = (index: number): ListFocus => ({ row: index, part: 'row' })
const actions = (index: number): ListFocus => ({ row: index, part: 'actions' })

describe('The keyboard of the page list', () => {
	it('moves down and up among the page rows and the create row, wrapping', () => {
		// Three pages: rows 0, 1, 2 and the create row 3.
		expect(listKey(row(0), 'ArrowDown', 3)).toEqual(row(1))
		expect(listKey(row(2), 'ArrowDown', 3)).toEqual(row(3))
		expect(listKey(row(3), 'ArrowDown', 3)).toEqual(row(0))
		expect(listKey(row(0), 'ArrowUp', 3)).toEqual(row(3))
		expect(listKey(row(3), 'ArrowUp', 3)).toEqual(row(2))
		// From a "..." button the arrows move to the next and previous row, not to a button.
		expect(listKey(actions(1), 'ArrowDown', 3)).toEqual(row(2))
		expect(listKey(actions(1), 'ArrowUp', 3)).toEqual(row(0))
	})

	it('goes to the first and the last row with Home and End', () => {
		expect(listKey(row(2), 'Home', 3)).toEqual(row(0))
		expect(listKey(row(0), 'End', 3)).toEqual(row(3))
		expect(listKey(actions(1), 'End', 3)).toEqual(row(3))
	})

	it('moves right to the "..." button of a page row and left back', () => {
		expect(listKey(row(1), 'ArrowRight', 3)).toEqual(actions(1))
		expect(listKey(actions(1), 'ArrowLeft', 3)).toEqual(row(1))
		// The create row has no "..." button; a row is already left of its button.
		expect(listKey(row(3), 'ArrowRight', 3)).toBeNull()
		expect(listKey(row(1), 'ArrowLeft', 3)).toBeNull()
		expect(listKey(actions(1), 'ArrowRight', 3)).toBeNull()
	})

	it('answers nothing for another key', () => {
		for (const key of ['a', 'Enter', ' ', 'Escape', 'Tab', 'PageDown']) {
			expect(listKey(row(1), key, 3), key).toBeNull()
		}
	})

	it('opens on the current page, or on the create row with the up arrow', () => {
		for (const key of ['Enter', ' ', 'ArrowDown']) {
			expect(openFocus(key, pages, 'b'), key).toEqual(row(1))
		}
		expect(openFocus('ArrowUp', pages, 'b')).toEqual(row(3))
		expect(openFocus('a', pages, 'b')).toBeNull()
		// A current page the list does not hold (nothing published yet) opens on the first row.
		expect(openFocus('Enter', pages, 'zz')).toEqual(row(0))
	})
})

describe('Each page row has a menu of seven actions', () => {
	it('The menu of actions lists seven actions', () => {
		expect(ACTIONS).toEqual([
			'rename',
			'duplicate',
			'background',
			'tools',
			'delete',
			'moveUp',
			'moveDown',
		])
		// The arrows, Home and End move among the seven actions, wrapping.
		expect(actionKey(0, 'ArrowDown')).toBe(1)
		expect(actionKey(6, 'ArrowDown')).toBe(0)
		expect(actionKey(0, 'ArrowUp')).toBe(6)
		expect(actionKey(3, 'ArrowUp')).toBe(2)
		expect(actionKey(3, 'Home')).toBe(0)
		expect(actionKey(1, 'End')).toBe(6)
		expect(actionKey(2, 'x')).toBeNull()
	})
})

describe('The actions that can apply', () => {
	it('deletes a page only when another remains', () => {
		expect(canDelete(pages)).toBe(true)
		expect(canDelete(pages.slice(0, 2))).toBe(true)
		expect(canDelete(pages.slice(0, 1))).toBe(false)
	})

	it('moves up every page but the first and down every page but the last', () => {
		expect(pages.map((p) => canMoveUp(pages, p.id))).toEqual([false, true, true])
		expect(pages.map((p) => canMoveDown(pages, p.id))).toEqual([true, true, false])
		expect(canMoveUp(pages.slice(0, 1), 'a')).toBe(false)
		expect(canMoveDown(pages.slice(0, 1), 'a')).toBe(false)
		expect(canMoveUp(pages, 'zz')).toBe(false)
		expect(canMoveDown(pages, 'zz')).toBe(false)
	})
})

describe('The neighbour page of Page Up and Page Down', () => {
	it('gives the page before or after the current one', () => {
		expect(stepTarget(pages, 'b', 'previous')).toBe('a')
		expect(stepTarget(pages, 'b', 'next')).toBe('c')
		expect(stepTarget(pages, 'a', 'next')).toBe('b')
	})

	it('does not wrap at the ends', () => {
		expect(stepTarget(pages, 'a', 'previous')).toBeNull()
		expect(stepTarget(pages, 'c', 'next')).toBeNull()
		expect(stepTarget(pages.slice(0, 1), 'a', 'next')).toBeNull()
		expect(stepTarget(pages, 'zz', 'next')).toBeNull()
	})
})

describe('The drop index of a drag', () => {
	// Three rows of 32 px from y = 100.
	const boxes = [
		{ top: 100, bottom: 132 },
		{ top: 132, bottom: 164 },
		{ top: 164, bottom: 196 },
	]

	it('finds the slot between the rows from the pointer', () => {
		expect(dropSlot(90, boxes)).toBe(0)
		expect(dropSlot(110, boxes)).toBe(0)
		expect(dropSlot(120, boxes)).toBe(1)
		expect(dropSlot(150, boxes)).toBe(2)
		expect(dropSlot(185, boxes)).toBe(3)
		expect(dropSlot(400, boxes)).toBe(3)
	})

	it('gives no move for the start slot', () => {
		// The row at index 1 dropped just before or just after itself stays where it is.
		expect(dropIndex(1, 1)).toBeNull()
		expect(dropIndex(1, 2)).toBeNull()
	})

	it('converts the slot to the position after the removal of the row', () => {
		// "C" (index 2) dropped before "A" (slot 0) goes to the front.
		expect(dropIndex(2, 0)).toBe(0)
		// "A" (index 0) dropped after "C" (slot 3) goes to the end, index 2 once it is removed.
		expect(dropIndex(0, 3)).toBe(2)
		expect(dropIndex(0, 2)).toBe(1)
		expect(dropIndex(2, 1)).toBe(1)
	})
})
