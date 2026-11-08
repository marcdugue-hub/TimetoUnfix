import type { PageInfo } from '../../core-pkg/board'

/** Where the focus is in the page list: a row (a page row, or the create row at `pageCount`), or
 * the "..." button of a page row. */
export interface ListFocus {
	row: number
	part: 'row' | 'actions'
}

/** The five actions of a page row, in the brief's order. */
export type PageAction = 'rename' | 'duplicate' | 'delete' | 'moveUp' | 'moveDown'
export const ACTIONS: readonly PageAction[] = []

export function listKey(_focus: ListFocus, _key: string, _pageCount: number): ListFocus | null {
	throw new Error('not implemented')
}

export function openFocus(
	_key: string,
	_pages: readonly PageInfo[],
	_current: string,
): ListFocus | null {
	throw new Error('not implemented')
}

export function actionKey(_index: number, _key: string): number | null {
	throw new Error('not implemented')
}

export function canDelete(_pages: readonly PageInfo[]): boolean {
	throw new Error('not implemented')
}

export function canMoveUp(_pages: readonly PageInfo[], _id: string): boolean {
	throw new Error('not implemented')
}

export function canMoveDown(_pages: readonly PageInfo[], _id: string): boolean {
	throw new Error('not implemented')
}

export function stepTarget(
	_pages: readonly PageInfo[],
	_current: string,
	_direction: 'previous' | 'next',
): string | null {
	throw new Error('not implemented')
}

export function dropSlot(_y: number, _boxes: readonly { top: number; bottom: number }[]): number {
	throw new Error('not implemented')
}

export function dropIndex(_from: number, _slot: number): number | null {
	throw new Error('not implemented')
}
