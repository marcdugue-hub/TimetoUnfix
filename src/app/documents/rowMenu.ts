import type { Key } from '../../i18n'

/** One item of the More menu of a board row (change `documents-row-more-menu`, design D6). */
export interface RowMenuItem {
	id: string
	label: Key
	/** Set on the destructive item only. */
	danger?: true
}

/** A run of items; two groups are drawn with a separator between them. */
export interface RowMenuGroup {
	items: RowMenuItem[]
}

export function rowMenuGroups(): RowMenuGroup[] {
	return []
}
