import type { DocumentsList, Folder, MineEntry, SharedEntry } from '../collab/documents'

/** The labels the grouping needs: the title of a board without one, the name of an unnamed
 * default folder. */
export interface FolderLabels {
	untitled: string
	defaultFolder: string
}

/** A folder of "My boards" with its boards. */
export interface MyFolder {
	folder: Folder
	boards: MineEntry[]
}

/** A group of "Shared with me": a folder of a creator with its boards. */
export interface SharedGroup {
	folder: Folder
	creator: string
	boards: SharedEntry[]
}

export function myFolders(_list: DocumentsList, _query: string, _labels: FolderLabels): MyFolder[] {
	return []
}

export function sharedGroups(
	_list: DocumentsList,
	_query: string,
	_labels: FolderLabels,
): SharedGroup[] {
	return []
}

export function folderLabel(_folder: Folder, _defaultFolder: string): string {
	return ''
}
