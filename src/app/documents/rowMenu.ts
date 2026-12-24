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

/** The items of the menu in their groups (design D6): the folder change adds `move` to the first. */
export function rowMenuGroups(options: { move: boolean } = { move: false }): RowMenuGroup[] {
	const first: RowMenuItem[] = [
		{ id: 'rename', label: 'documents.rename' },
		{ id: 'duplicate', label: 'documents.duplicate' },
		{ id: 'share', label: 'documents.share' },
		{ id: 'versions', label: 'versions.button' },
		{ id: 'download', label: 'documents.download' },
	]
	// Move to, on the rows of "My boards" only (change `board-folders`, design D6).
	if (options.move) first.push({ id: 'move', label: 'folders.moveTo' })
	return [{ items: first }, { items: [{ id: 'delete', label: 'documents.delete', danger: true }] }]
}

/** The items of the More menu of a template row (change `personal-page-templates`, design D12). */
export function templateMenuGroups(): RowMenuGroup[] {
	return [
		{
			items: [
				{ id: 'rename', label: 'documents.rename' },
				{ id: 'duplicate', label: 'documents.duplicate' },
			],
		},
		{ items: [{ id: 'delete', label: 'documents.delete', danger: true }] },
	]
}

/** The items of the More menu of a custom folder (change `board-folders`, design D6). */
export function folderMenuGroups(): RowMenuGroup[] {
	return [
		{ items: [{ id: 'rename', label: 'documents.rename' }] },
		{ items: [{ id: 'delete', label: 'documents.delete', danger: true }] },
	]
}
