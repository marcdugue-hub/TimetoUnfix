import { describe, expect, it } from 'vitest'
import type { DocumentsList, Folder, MineEntry, SharedEntry } from '../collab/documents'
import { folderLabel, myFolders, sharedGroups } from './folders'

const LABELS = { untitled: 'Untitled board', defaultFolder: 'Default folder' }

const ADA: Folder = { id: 'f-ada', name: 'Ada', default: true }
const ZEBRA: Folder = { id: 'f-zebra', name: 'Zebra', default: false }
const CLIENTS: Folder = { id: 'f-clients', name: 'clients', default: false }

function mine(name: string, title: string, updated: number, folder: string): MineEntry {
	return { name, title, updated, folder }
}

function shared(
	name: string,
	title: string,
	updated: number,
	folder: Folder,
	creator: string,
): SharedEntry {
	return { name, title, updated, folder, creator }
}

function listing(parts: Partial<DocumentsList>): DocumentsList {
	return { folders: [], mine: [], shared: [], trash: [], ...parts }
}

/** The groups as names of folders and titles of boards, for short assertions. */
function titles(groups: { folder: Folder; boards: { title: string }[] }[]) {
	return groups.map((g) => [g.folder.name, g.boards.map((b) => b.title)])
}

describe('My boards groups the boards by folder', () => {
	it('My boards shows the folders in order', () => {
		const list = listing({
			// The server gives the folders by creation time: Zebra before clients.
			folders: [ZEBRA, ADA, CLIENTS],
			mine: [
				mine('o', 'Old', 1, ZEBRA.id),
				mine('p', 'Plan', 2, ADA.id),
				mine('f', 'Fresh', 3, ZEBRA.id),
			],
		})
		expect(titles(myFolders(list, '', LABELS))).toEqual([
			['Ada', ['Plan']],
			['clients', []],
			['Zebra', ['Fresh', 'Old']],
		])
	})

	it('Search hides the folders without a matching board', () => {
		const list = listing({
			folders: [ADA, { id: 'f-c', name: 'Clients', default: false }],
			mine: [
				mine('p', 'Plan', 3, ADA.id),
				mine('t', 'Target', 2, ADA.id),
				mine('c', 'Planning crew', 1, 'f-c'),
			],
		})
		expect(titles(myFolders(list, 'plan', LABELS))).toEqual([
			['Ada', ['Plan']],
			['Clients', ['Planning crew']],
		])
		expect(titles(myFolders(list, 'target', LABELS))).toEqual([['Ada', ['Target']]])
		expect(titles(myFolders(list, '  ', LABELS))).toEqual([
			['Ada', ['Plan', 'Target']],
			['Clients', ['Planning crew']],
		])
		// A board without a title is searched by the label it shows.
		const untitled = listing({ folders: [ADA], mine: [mine('u', '', 1, ADA.id)] })
		expect(titles(myFolders(untitled, 'untitled', LABELS))).toEqual([['Ada', ['']]])
	})
})

describe("Shared with me groups the boards by their creator's folder", () => {
	it('Folders of two creators with the same name stay apart', () => {
		const ofAda: Folder = { id: 'f-a', name: 'Clients', default: false }
		const ofCleo: Folder = { id: 'f-c', name: 'Clients', default: false }
		const list = listing({
			shared: [
				shared('g', 'Gamma', 2, ofCleo, 'Cleo'),
				shared('a', 'Alpha', 1, ofAda, 'Ada'),
				shared('b', 'Beta', 3, { id: 'f-b', name: null, default: true }, 'Bea'),
			],
		})
		const groups = sharedGroups(list, '', LABELS)
		expect(groups.map((g) => [g.folder.id, g.creator, g.boards.map((b) => b.title)])).toEqual([
			['f-a', 'Ada', ['Alpha']],
			['f-c', 'Cleo', ['Gamma']],
			['f-b', 'Bea', ['Beta']],
		])
		expect(sharedGroups(list, 'gamma', LABELS).map((g) => g.folder.id)).toEqual(['f-c'])
	})
})

describe('Each owner has a default folder that cannot be deleted', () => {
	it('A default folder without a given name shows the label Default folder', () => {
		expect(folderLabel({ id: 'd', name: null, default: true }, 'Default folder')).toBe(
			'Default folder',
		)
		expect(folderLabel(ADA, 'Default folder')).toBe('Ada')
		expect(folderLabel(ZEBRA, 'Default folder')).toBe('Zebra')
	})
})
