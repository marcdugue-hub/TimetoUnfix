import { describe, expect, it } from 'vitest'
import { folderMenuGroups, rowMenuGroups } from './rowMenu'

describe('Each board row groups its secondary actions in a More menu', () => {
	it('The More menu lists the actions of the row in two groups', () => {
		const groups = rowMenuGroups({ move: true })
		expect(groups.map((group) => group.items.map((item) => item.id))).toEqual([
			['rename', 'duplicate', 'share', 'versions', 'download', 'move'],
			['delete'],
		])
		const flagged = groups.flatMap((group) => group.items).filter((item) => item.danger)
		expect(flagged.map((item) => item.id)).toEqual(['delete'])
	})
})

describe('The documents page sets its primary and destructive actions apart', () => {
	it('Delete is set apart at the end of a board row', () => {
		const groups = rowMenuGroups({ move: true })
		// One separator sits between two groups.
		expect(groups).toHaveLength(2)
		const last = groups[groups.length - 1]
		expect(last?.items[last.items.length - 1]?.id).toBe('delete')
	})
})

describe("Shared with me groups the boards by their creator's folder", () => {
	it('A shared board has no Move to', () => {
		const groups = rowMenuGroups({ move: false })
		expect(groups.map((group) => group.items.map((item) => item.id))).toEqual([
			['rename', 'duplicate', 'share', 'versions', 'download'],
			['delete'],
		])
	})
})

describe('Each folder has a More menu', () => {
	it('The menus of the folders list their actions', () => {
		const groups = folderMenuGroups()
		expect(groups.map((group) => group.items.map((item) => item.id))).toEqual([
			['rename'],
			['delete'],
		])
		const flagged = groups.flatMap((group) => group.items).filter((item) => item.danger)
		expect(flagged.map((item) => item.id)).toEqual(['delete'])
	})
})
