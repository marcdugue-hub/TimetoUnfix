import type { Rect } from './box'

/**
 * The scopes of an export (spec `export`, change `frames`, design D12): which drawn parts a file
 * keeps and which box it has. Pure functions, so that a unit test checks them without a browser.
 */

/** A shape of the page as the scope reads it: its id, its parent and whether it is a frame. */
export interface ScopeShape {
	id: string
	parent?: string | undefined
	frame: boolean
}

/** A drawn part as the scope reads it: its id and the rect the box of the export would add. */
export interface ScopePart {
	id: string
	rect: Rect
	shadow: boolean
	line?: number
	label?: Rect
}

/**
 * The ids a Selection export keeps: the selected shapes and, at every depth, the shapes whose
 * parent chain reaches one of them, minus the frames. Stub (frames, task 15.1).
 */
export function selectionIds(
	_selected: readonly string[],
	_shapes: readonly ScopeShape[],
): Set<string> {
	return new Set()
}

/** The parts of these ids, in paint order. Stub (frames, task 15.1). */
export function partsOfIds<T extends { id: string }>(_parts: readonly T[], _ids: Set<string>): T[] {
	return []
}

/** The parts that meet the rectangle of a frame. Stub (frames, task 15.1). */
export function frameParts<T extends ScopePart>(_parts: readonly T[], _frame: Rect): T[] {
	return []
}

/** The box of a Frame export: the rectangle of the frame, with no margin. Stub (task 15.1). */
export function frameBox(_frame: Rect): Rect {
	throw new Error('not implemented')
}
