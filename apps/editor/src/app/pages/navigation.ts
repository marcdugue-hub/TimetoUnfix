import type { PageInfo } from '../../core-pkg/board'

/**
 * The pure rules of the page list (change `pages-ui`, design D2, D4, D5, D6): where the focus goes
 * on a key, which actions can apply, the neighbour page of Page Up and Page Down, and where a
 * dragged row lands. The component reads them and decides nothing of its own.
 */

/** Where the focus is in the page list: a row (a page row, or the create row at `pageCount`), or
 * the "..." button of a page row. */
export interface ListFocus {
	row: number
	part: 'row' | 'actions'
}

/** The seven actions of a page row, in the brief's order (Background color… since
 * `page-background`, after Duplicate; Tools… since `page-tool-sets`, after Background color…). */
export type PageAction =
	| 'rename'
	| 'duplicate'
	| 'background'
	| 'tools'
	| 'exportTemplate'
	| 'delete'
	| 'moveUp'
	| 'moveDown'
export const ACTIONS: readonly PageAction[] = [
	'rename',
	'duplicate',
	'background',
	'tools',
	'delete',
	'moveUp',
	'moveDown',
]

/**
 * The actions of a menu: the seven, and Export as template after Tools… when the page offers it
 * (change `personal-page-templates`, design D13).
 */
export function actionsOf(exportTemplate: boolean): readonly PageAction[] {
	if (!exportTemplate) return ACTIONS
	const at = ACTIONS.indexOf('tools') + 1
	return [...ACTIONS.slice(0, at), 'exportTemplate', ...ACTIONS.slice(at)]
}

/**
 * The focus after a key in the list, or `null` when the key moves nothing. The up and down arrows
 * move among the rows (page rows and the create row, never a "..." button) and wrap; Home and End
 * go to the first and the last row; the right arrow goes from a page row to its "..." button and
 * the left arrow back.
 */
export function listKey(focus: ListFocus, key: string, pageCount: number): ListFocus | null {
	const rows = pageCount + 1
	switch (key) {
		case 'ArrowDown':
			return { row: (focus.row + 1) % rows, part: 'row' }
		case 'ArrowUp':
			return { row: (focus.row - 1 + rows) % rows, part: 'row' }
		case 'Home':
			return { row: 0, part: 'row' }
		case 'End':
			return { row: pageCount, part: 'row' }
		case 'ArrowRight':
			return focus.part === 'row' && focus.row < pageCount
				? { row: focus.row, part: 'actions' }
				: null
		case 'ArrowLeft':
			return focus.part === 'actions' ? { row: focus.row, part: 'row' } : null
		default:
			return null
	}
}

/** The focus of the list opened by a key on the control: Enter, Space and the down arrow open it
 * on the current page, the up arrow on the create row; another key opens nothing. */
export function openFocus(
	key: string,
	pages: readonly PageInfo[],
	current: string,
): ListFocus | null {
	if (key === 'ArrowUp') return { row: pages.length, part: 'row' }
	if (key !== 'Enter' && key !== ' ' && key !== 'ArrowDown') return null
	return {
		row: Math.max(
			0,
			pages.findIndex((p) => p.id === current),
		),
		part: 'row',
	}
}

/** The focused action after a key in the menu of actions, wrapping; `null` for another key. */
export function actionKey(index: number, key: string, count = ACTIONS.length): number | null {
	switch (key) {
		case 'ArrowDown':
			return (index + 1) % count
		case 'ArrowUp':
			return (index - 1 + count) % count
		case 'Home':
			return 0
		case 'End':
			return count - 1
		default:
			return null
	}
}

/** A document keeps at least one page. */
export function canDelete(pages: readonly PageInfo[]): boolean {
	return pages.length > 1
}

export function canMoveUp(pages: readonly PageInfo[], id: string): boolean {
	return pages.findIndex((p) => p.id === id) > 0
}

export function canMoveDown(pages: readonly PageInfo[], id: string): boolean {
	const at = pages.findIndex((p) => p.id === id)
	return at >= 0 && at < pages.length - 1
}

/** The page before or after the current one, or `null` at the ends: no wrap. */
export function stepTarget(
	pages: readonly PageInfo[],
	current: string,
	direction: 'previous' | 'next',
): string | null {
	const at = pages.findIndex((p) => p.id === current)
	if (at < 0) return null
	return pages[at + (direction === 'next' ? 1 : -1)]?.id ?? null
}

/** The slot a pointer at `y` designates between rows: 0 before the first row, `boxes.length`
 * after the last; the middle of a row splits it. Client coordinates, so a scroll shifts nothing. */
export function dropSlot(y: number, boxes: readonly { top: number; bottom: number }[]): number {
	return boxes.filter((b) => (b.top + b.bottom) / 2 < y).length
}

/** The index a row at `from` takes once dropped in `slot`, counted after its removal; `null` when
 * the slot is just before or just after the row (no move). */
export function dropIndex(from: number, slot: number): number | null {
	if (slot === from || slot === from + 1) return null
	return slot > from ? slot - 1 : slot
}
