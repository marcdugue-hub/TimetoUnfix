import type { DocumentsList, Folder, MineEntry, SharedEntry } from '../collab/documents'
import { matches } from './search'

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

/** The name of `folder`, or `defaultFolder` for a default folder never named. */
export function folderLabel(folder: Folder, defaultFolder: string): string {
	return folder.name ?? defaultFolder
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

/** The boards `boards` that match `query` (all of them while it is blank), the most recently
 * changed first. */
function found<E extends MineEntry | SharedEntry>(
	boards: E[],
	query: string,
	labels: FolderLabels,
): E[] {
	return boards
		.filter((b) => matches(b.title || labels.untitled, query))
		.sort((a, b) => b.updated - a.updated || a.name.localeCompare(b.name))
}

/**
 * The folders of "My boards" in their order (change `board-folders`, design D6): the default
 * folder first, then by name ignoring case and accents, then by id; each with its boards matching
 * `query`. While `query` is not blank, a folder without a matching board is left out.
 */
export function myFolders(list: DocumentsList, query: string, labels: FolderLabels): MyFolder[] {
	const searching = query.trim() !== ''
	return [...list.folders]
		.sort(
			(a, b) =>
				Number(b.default) - Number(a.default) ||
				byName(folderLabel(a, labels.defaultFolder), folderLabel(b, labels.defaultFolder)) ||
				a.id.localeCompare(b.id),
		)
		.map((folder) => ({
			folder,
			boards: found(
				list.mine.filter((b) => b.folder === folder.id),
				query,
				labels,
			),
		}))
		.filter((group) => !searching || group.boards.length > 0)
}

/**
 * The groups of "Shared with me" (design D6): one per folder of a creator, by folder name, then
 * creator name, then folder id; each with its boards matching `query`, groups without one left out.
 */
export function sharedGroups(
	list: DocumentsList,
	query: string,
	labels: FolderLabels,
): SharedGroup[] {
	const groups = new Map<string, SharedGroup>()
	for (const board of list.shared) {
		const group = groups.get(board.folder.id) ?? {
			folder: board.folder,
			creator: board.creator,
			boards: [],
		}
		group.boards.push(board)
		groups.set(board.folder.id, group)
	}
	return [...groups.values()]
		.map((group) => ({ ...group, boards: found(group.boards, query, labels) }))
		.filter((group) => group.boards.length > 0)
		.sort(
			(a, b) =>
				byName(
					folderLabel(a.folder, labels.defaultFolder),
					folderLabel(b.folder, labels.defaultFolder),
				) ||
				byName(a.creator, b.creator) ||
				a.folder.id.localeCompare(b.folder.id),
		)
}
