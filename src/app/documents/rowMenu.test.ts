import { describe, expect, it } from 'vitest'
import { rowMenuGroups } from './rowMenu'

describe('Each board row groups its secondary actions in a More menu', () => {
	it('The More menu lists the actions of the row in two groups', () => {
		const groups = rowMenuGroups()
		expect(groups.map((group) => group.items.map((item) => item.id))).toEqual([
			['rename', 'duplicate', 'share', 'versions', 'download'],
			['delete'],
		])
		const flagged = groups.flatMap((group) => group.items).filter((item) => item.danger)
		expect(flagged.map((item) => item.id)).toEqual(['delete'])
	})
})

describe('The documents page sets its primary and destructive actions apart', () => {
	it('Delete is set apart at the end of a board row', () => {
		const groups = rowMenuGroups()
		// One separator sits between two groups.
		expect(groups).toHaveLength(2)
		const last = groups[groups.length - 1]
		expect(last?.items[last.items.length - 1]?.id).toBe('delete')
	})
})
